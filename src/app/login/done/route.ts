import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { linkBrowserToAccount } from "@/lib/identity";
import { safeReturnPath } from "@/lib/sign-in";

/**
 * Where "Continue with Google / Microsoft" lands once Better Auth has signed
 * the person in: like a password sign-in, the votes this browser cast while
 * signed out move to the account, then it goes on to where they were headed.
 */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) redirect("/login");
  await linkBrowserToAccount(user.id);
  redirect(safeReturnPath(new URL(request.url).searchParams.get("next")) ?? "/my-polls");
}
