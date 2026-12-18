import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function currentAccount() {
  const token = (await cookies()).get("auth_token")?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return typeof claims !== "string" && typeof claims.id === "string" ? claims : null;
  } catch {
    return null;
  }
}
