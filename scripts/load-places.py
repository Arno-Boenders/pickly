"""
Loads places from Overture Maps into the `places` table, one country at a time.

  pip install duckdb
  DATABASE_URL=postgres://… python3 scripts/load-places.py BE NL

Reads the latest Overture release straight from its public S3 bucket (no
account needed), keeps the kinds of places polls are about (food and drink,
sport, venues, sights, lodging), and replaces each country's rows in one
transaction, so search never sees a half-loaded country. Needs `psql` and `curl`.
"""

import os
import re
import subprocess
import sys
import tempfile

import duckdb

BUCKET = "https://overturemaps-us-west-2.s3.amazonaws.com"

# Overture isn't partitioned by country, but filtering on a rough bounding
# box first lets DuckDB skip most of the files. Add a country here to load it.
COUNTRY_BOXES = {
    "BE": (2.5, 49.49, 6.41, 51.51),
    "NL": (3.3, 50.75, 7.23, 53.56),
    "LU": (5.73, 49.44, 6.53, 50.19),
    "FR": (-5.2, 41.3, 9.6, 51.1),
    "DE": (5.8, 47.2, 15.1, 55.1),
}

# Top-level Overture categories worth offering as poll options.
TOP_CATEGORIES = [
    "food_and_drink",
    "sports_and_recreation",
    "arts_and_entertainment",
    "cultural_and_historic",
    "lodging",
    "geographic_entities",
]

# Overture puts business-registry entries at 0.5; most are real places.
MIN_CONFIDENCE = 0.45


def latest_release() -> str:
    # curl rather than urllib: python.org builds on macOS ship without CA certificates.
    listing = subprocess.run(
        ["curl", "-sSf", f"{BUCKET}/?list-type=2&prefix=release/&delimiter=/"],
        check=True, capture_output=True, text=True,
    ).stdout
    releases = re.findall(r"<Prefix>release/([^/<]+)/</Prefix>", listing)
    if not releases:
        sys.exit("No Overture releases found")
    return sorted(releases)[-1]


EXPORT_SQL = """
WITH raw AS (
  SELECT
    id,
    trim(names.primary) AS name,
    basic_category AS category,
    taxonomy.hierarchy AS h,
    addresses[1] AS a,
    st_y(st_centroid(geometry)) AS lat,
    st_x(st_centroid(geometry)) AS lng,
    confidence
  FROM read_parquet('s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*', hive_partitioning = 1)
  WHERE bbox.xmin BETWEEN {west} AND {east} AND bbox.ymin BETWEEN {south} AND {north}
    AND addresses[1].country = '{country}'
    AND confidence >= {min_confidence}
    AND operating_status IS DISTINCT FROM 'permanently_closed'
    AND taxonomy.hierarchy[1] IN ({tops})
    AND names.primary IS NOT NULL
),
tidy AS (
  SELECT *,
    -- Business-registry rows come in capitals ("RINGLAAN 9", "BRUXELLES").
    CASE WHEN a.freeform = upper(a.freeform) THEN title_case(a.freeform) ELSE a.freeform END AS street,
    CASE WHEN a.locality = upper(a.locality) THEN title_case(a.locality) ELSE a.locality END AS city
  FROM raw
)
SELECT
  id,
  CASE WHEN name = upper(name) AND length(name) > 5 THEN title_case(name) ELSE name END AS name,
  category,
  CASE
    WHEN category IN ('cafe', 'coffee_shop', 'tea_room') THEN 'cafe'
    WHEN category = 'art_gallery' THEN 'activity'
    WHEN h[2] IN ('restaurant', 'casual_eatery') THEN 'restaurant'
    WHEN h[2] IN ('alcoholic_beverage_venue', 'nightlife_venue') THEN 'bar'
    WHEN h[2] = 'non_alcoholic_beverage_venue' THEN 'cafe'
    WHEN h[2] IN ('sport_or_fitness_facility', 'sport_or_recreation_club') THEN 'sport'
    WHEN h[1] = 'arts_and_entertainment' AND h[2] NOT IN ('spiritual_advising', 'ticket_office_or_booth', 'arts_and_crafts_space') THEN 'activity'
    WHEN h[2] IN ('park', 'historic_site', 'memorial_site', 'cultural_center') THEN 'activity'
  END AS chip,
  street,
  a.postcode AS postcode,
  city,
  '{country}' AS country,
  round(lat, 6) AS lat,
  round(lng, 6) AS lng,
  round(confidence, 3) AS confidence,
  -- Keep in step with normalizeSearch() in src/lib/places.ts.
  trim(regexp_replace(lower(strip_accents(concat_ws(' ', name, street, city))), '[^\\pL\\pN]+', ' ', 'g')) AS search
FROM tidy
"""

COLUMNS = "id, name, category, chip, street, postcode, city, country, lat, lng, confidence, search"


def main() -> None:
    countries = [c.upper() for c in sys.argv[1:]] or ["BE"]
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        sys.exit("Set DATABASE_URL")
    unknown = [c for c in countries if c not in COUNTRY_BOXES]
    if unknown:
        sys.exit(f"No bounding box for {', '.join(unknown)}: add it to COUNTRY_BOXES")

    release = latest_release()
    print(f"Overture release {release}")
    con = duckdb.connect()
    con.sql("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region = 'us-west-2';")
    # "SINT-NIKLAAS" -> "Sint-Niklaas": capitalise after spaces and hyphens.
    con.sql("""
      CREATE MACRO cap(w) AS upper(w[1]) || w[2:];
      CREATE MACRO title_case(s) AS array_to_string(list_transform(string_split(lower(s), ' '),
        lambda word: array_to_string(list_transform(string_split(word, '-'), lambda part: cap(part)), '-')), ' ');
    """)

    with tempfile.TemporaryDirectory() as tmp:
        for country in countries:
            west, south, east, north = COUNTRY_BOXES[country]
            csv_path = os.path.join(tmp, f"{country}.csv")
            query = EXPORT_SQL.format(
                release=release, country=country, west=west, south=south, east=east, north=north,
                min_confidence=MIN_CONFIDENCE, tops=", ".join(f"'{t}'" for t in TOP_CATEGORIES),
            )
            con.sql(f"COPY ({query}) TO '{csv_path}' (HEADER, DELIMITER ',')")
            rows = con.sql(f"SELECT count(*) FROM read_csv('{csv_path}')").fetchall()[0][0]
            if rows == 0:
                sys.exit(f"{country}: Overture returned no places, keeping the current rows")

            load_sql = os.path.join(tmp, f"{country}.sql")
            with open(load_sql, "w") as f:
                f.write(f"DELETE FROM places WHERE country = '{country}';\n")
                f.write(f"\\copy places ({COLUMNS}) FROM '{csv_path}' WITH (FORMAT csv, HEADER true)\n")
                f.write("ANALYZE places;\n")
            # One transaction per country: -1 rolls everything back on any error.
            subprocess.run(
                ["psql", database_url, "-1", "-v", "ON_ERROR_STOP=1", "-q", "-f", load_sql], check=True
            )
            print(f"{country}: {rows} places")


if __name__ == "__main__":
    main()
