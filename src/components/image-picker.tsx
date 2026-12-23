"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_IMAGE_BYTES, prepareImage } from "@/lib/images";
import { cn } from "@/lib/utils";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";

/**
 * Picks an image, shrinks it in the browser, uploads it to /api/uploads,
 * and reports the public URL. Uploads start immediately on selection
 * so submitting the poll never has to wait on a file transfer.
 */
export function ImagePicker({
  value,
  onChange,
  label,
  size = "sm",
  className,
}: {
  value: string;
  onChange: (url: string) => void;
  label: string;
  /** "lg" renders a square preview tile for image-kind options. */
  size?: "sm" | "lg";
  className?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const d = useDict().imagePicker;
  const t = useFmt();
  const translateError = useTranslateError();

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(d.notAnImage);
      return;
    }

    setUploading(true);
    try {
      const blob = await prepareImage(file);
      if (blob.size > MAX_IMAGE_BYTES) {
        toast.error(d.tooLarge);
        return;
      }

      const response = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": blob.type },
        body: blob,
      });
      const result = (await response.json().catch(() => null)) as
        | { ok: true; url: string }
        | { ok: false; error: string }
        | null;
      if (!result?.ok) {
        toast.error(result?.error ? translateError(result.error) : d.uploadFailed);
        return;
      }

      onChange(result.url);
    } catch {
      toast.error(d.cantProcess);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => handleFile(e.target.files?.[0])}
        disabled={uploading}
      />
      {value && size === "lg" ? (
        <div className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="size-24 rounded-lg border object-cover" />
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            onClick={() => onChange("")}
            aria-label={t(d.remove, { label })}
            className="absolute -top-2 -right-2 rounded-full bg-surface shadow-sm"
          >
            <X className="size-3" />
          </Button>
        </div>
      ) : value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="size-8 shrink-0 rounded object-cover" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange("")}
            aria-label={t(d.removeImageFor, { label })}
          >
            <X className="size-4" /> {d.removeImage}
          </Button>
        </>
      ) : size === "lg" ? (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          aria-label={t(d.add, { label })}
          className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <>
              <ImagePlus className="size-5" />
              Add image
            </>
          )}
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          aria-label={t(d.addImageFor, { label })}
        >
          {uploading ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Uploading…
            </>
          ) : (
            <>
              <ImagePlus className="size-4" /> {d.addImage}
            </>
          )}
        </Button>
      )}
    </div>
  );
}
