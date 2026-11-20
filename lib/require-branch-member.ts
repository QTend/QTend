// lib/require-branch-member.ts
import "server-only";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { connectToDB } from "@/utils/connectToDb";
import Membership from "@/utils/models/Membership";

export async function requireBranchMember(branchId: string) {
  // Reject malformed IDs before they reach the database
  if (!mongoose.Types.ObjectId.isValid(branchId)) return null;

  const session: any = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  await connectToDB();

  const membership = await Membership.findOne({
    userId: session.user.id,
    branchId,
  }).lean();

  return membership; // null = not allowed
}