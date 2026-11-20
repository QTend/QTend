"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { requireBranchMember } from "@/lib/require-branch-member";
import { connectToDB } from "@/utils/connectToDb";
import MenuCategory from "@/utils/models/MenuCategory";

export const createCategory = async ({
  branchId,
  name,
  isAvailable = true,
}: {
  branchId: string;
  name: string;
  isAvailable?: boolean;
}) => {
  // 1. Validate
  if (!isValidObjectId(branchId)) return { error: "Invalid branch" };
  if (typeof name !== "string") return { error: "Invalid name" };

  const cleanName = name.trim();
  if (!cleanName) return { error: "Category name can't be empty" };
  if (cleanName.length > 50) return { error: "Category name is too long" };
  if (typeof isAvailable !== "boolean") return { error: "Invalid availability" };

  // 2. Check membership
  const membership = await requireBranchMember(branchId);
  if (!membership) return { error: "Not allowed" };

  await connectToDB();

  // 3. Block duplicates in this branch ("Drinks" and "drinks" count as the same)
  const existing = await MenuCategory.findOne({ branchId, name: cleanName })
    .collation({ locale: "en", strength: 2 });

  if (existing) return { error: "A category with this name already exists" };

  // 4. Create
  await MenuCategory.create({ branchId, name: cleanName, isAvailable });

  // 5. Refresh
  revalidatePath("/", "layout");

  return { success: true, message: "Category created" };
};