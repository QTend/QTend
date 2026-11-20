"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { requireBranchMember } from "@/lib/require-branch-member";
import MenuCategory from "@/utils/models/MenuCategory";
import { connectToDB } from "@/utils/connectToDb";

type CategoryUpdates = {
  name?: string;
  isAvailable?: boolean;
};

export const updateCategory = async ({
  branchId,
  categoryId,
  updates,
}: {
  branchId: string;
  categoryId: string;
  updates: CategoryUpdates;
}) => {
  // 1. Validate the IDs
  if (!isValidObjectId(categoryId)) return { error: "Invalid category" };

  // 2. Check membership (also validates branchId and connects to the DB)
  const membership = await requireBranchMember(branchId);
  if (!membership) return { error: "Not allowed" };
  await connectToDB();

  // 3. Whitelist: only copy the fields we allow
  const fields: CategoryUpdates = {};

  if (updates.name !== undefined) {
    const name = updates.name.trim();
    if (!name) return { error: "Category name can't be empty" };
    fields.name = name;
  }

  if (updates.isAvailable !== undefined) {
    if (typeof updates.isAvailable !== "boolean") return { error: "Invalid availability" };
    fields.isAvailable = updates.isAvailable;
  }

  if (Object.keys(fields).length === 0) return { error: "Nothing to update" };

  // 4. Update, but only if the category belongs to this branch
  const category = await MenuCategory.findOneAndUpdate(
    { _id: categoryId, branchId },
    { $set: fields },
    { new: true }
  );

  if (!category) return { error: "Category not found" };

  // 5. Refresh the dashboard data
  revalidatePath("/", "layout");

  return { success: true };
};