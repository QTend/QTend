"use server"

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { requireBranchMember } from "@/lib/require-branch-member";
import { connectToDB } from "@/utils/connectToDb";
import MenuCategory from "@/utils/models/MenuCategory";
import MenuItem from "@/utils/models/MenuItem";
import { deleteCloudinaryImage } from "@/utils/cloudinary";

type CategoryUpdates = {
  name?: string;
  isAvailable?: boolean;
};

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


export const deleteCategory = async ({
  branchId,
  categoryId,
}: {
  branchId: string;
  categoryId: string;
}) => {
  // 1. Validate
  if (!isValidObjectId(categoryId)) return { error: "Invalid category" };

  // 2. Check membership
  const membership = await requireBranchMember(branchId);
  if (!membership) return { error: "Not allowed" };

  await connectToDB();

  // 3. Collect the item images before deleting, so we can clean them up after
  const items = await MenuItem.find({ categoryId, branchId })
    .select("image.publicId")
    .lean();

    // 4. Make sure the category exists in this branch
    const category = await MenuCategory.findOne({ _id: categoryId, branchId });
    if (!category) return { error: "Category not found" };

    // 5. Delete the items first, then the category
    let deletedCount = 0;

    try {
    const result = await MenuItem.deleteMany({ categoryId, branchId });
    deletedCount = result.deletedCount;

    await MenuCategory.deleteOne({ _id: categoryId, branchId });
    } catch (err) {
    console.error("Error deleting category:", err);
    return { error: "Failed to delete category" };
    }

  // 6. Clean up images (best effort: a failure here shouldn't fail the delete)
  for (const item of items as any[]) {
    if (item.image?.publicId) {
      await deleteCloudinaryImage(item.image.publicId).catch((err: any) =>
        console.error("Failed to clean up Cloudinary image:", err)
      );
    }
  }

  // 6. Refresh
  revalidatePath("/", "layout");

  return { success: true, message: `Category and ${deletedCount} items deleted.` };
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