"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { requireBranchMember } from "@/lib/require-branch-member";
import { connectToDB } from "@/utils/connectToDb";
import MenuCategory from "@/utils/models/MenuCategory";
import MenuItem from "@/utils/models/MenuItem";
import { deleteCloudinaryImage } from "@/utils/cloudinary";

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