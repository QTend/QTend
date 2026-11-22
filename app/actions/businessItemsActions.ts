"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { requireBranchMember } from "@/lib/require-branch-member";
import { connectToDB } from "@/utils/connectToDb";
import MenuItem from "@/utils/models/MenuItem";
import MenuCategory from "@/utils/models/MenuCategory";
import Zone from "@/utils/models/Zone";
import Branch from "@/utils/models/Branches";
import { deleteCloudinaryImage } from "@/utils/cloudinary";

type MenuItemUpdates = {
  name?: string;
  description?: string;
  price?: number;
  categoryId?: string;
  zoneId?: string;
  isAvailable?: boolean;
  image?: { url: string; publicId: string };
};

// Not exported, so allowed in a "use server" file
const CLOUDINARY_URL_PREFIX = "https://res.cloudinary.com/";

// ---------- UPDATE ----------
export async function updateMenuItem({
  branchId,
  itemId,
  updates,
}: {
  branchId: string;
  itemId: string;
  updates: MenuItemUpdates;
}) {
  if (!isValidObjectId(itemId)) return { error: "Invalid item" };

  const membership = await requireBranchMember(branchId);
  if (!membership) return { error: "Not allowed" };

  await connectToDB();

  const set: Record<string, unknown> = {};
  const unset: Record<string, 1> = {};

  // Name
  if (updates.name !== undefined) {
    if (typeof updates.name !== "string") return { error: "Invalid name" };
    const name = updates.name.trim();
    if (!name) return { error: "Item name can't be empty" };
    set.name = name;
  }

  // Description
  if (updates.description !== undefined) {
    if (typeof updates.description !== "string") return { error: "Invalid description" };
    set.description = updates.description.trim();
  }

  // Price
  if (updates.price !== undefined) {
    if (typeof updates.price !== "number" || !Number.isFinite(updates.price) || updates.price < 0) {
      return { error: "Invalid price" };
    }
    set.price = updates.price;
  }

  // Availability
  if (updates.isAvailable !== undefined) {
    if (typeof updates.isAvailable !== "boolean") return { error: "Invalid availability" };
    set.isAvailable = updates.isAvailable;
  }

  // Category: must belong to this branch
  if (updates.categoryId !== undefined) {
    if (!isValidObjectId(updates.categoryId)) return { error: "Invalid category" };
    const categoryExists = await MenuCategory.exists({ _id: updates.categoryId, branchId });
    if (!categoryExists) return { error: "Category not found" };
    set.categoryId = updates.categoryId;
  }

  // Zone: required on Pro, optional otherwise, must belong to this branch
  if (updates.zoneId !== undefined) {
    const branch: any = await Branch.findById(branchId).select("plans").lean();
    const isProPlan = branch?.plans?.planType === "pro";

    if (!updates.zoneId) {
      if (isProPlan) return { error: "Pro plan items must be assigned to a preparation zone" };
      unset.zoneId = 1;
    } else {
      if (!isValidObjectId(updates.zoneId)) return { error: "Invalid zone" };
      const zoneExists = await Zone.exists({ _id: updates.zoneId, branchId });
      if (!zoneExists) return { error: "Zone not found" };
      set.zoneId = updates.zoneId;
    }
  }

  // Image: must be a Cloudinary upload
  if (updates.image !== undefined) {
    const { url, publicId } = updates.image ?? {};
    if (typeof url !== "string" || !url.startsWith(CLOUDINARY_URL_PREFIX) || typeof publicId !== "string" || !publicId) {
      return { error: "Invalid image" };
    }
    set.image = { url, publicId };
  }

  if (Object.keys(set).length === 0 && Object.keys(unset).length === 0) {
    return { error: "Nothing to update" };
  }

  const updateQuery: Record<string, unknown> = {};
  if (Object.keys(set).length > 0) updateQuery.$set = set;
  if (Object.keys(unset).length > 0) updateQuery.$unset = unset;

  // new: false returns the item BEFORE the update, so we know the old image
  const oldItem: any = await MenuItem.findOneAndUpdate(
    { _id: itemId, branchId },
    updateQuery,
    { new: false }
  ).lean();

  if (!oldItem) return { error: "Menu item not found" };

  // If the image was replaced, delete the old one (only after the save succeeded)
  const oldPublicId = oldItem.image?.publicId;
  const newPublicId = (set.image as { publicId: string } | undefined)?.publicId;

  if (newPublicId && oldPublicId && oldPublicId !== newPublicId) {
    await deleteCloudinaryImage(oldPublicId).catch((err: any) =>
      console.error("Failed to clean up old image:", err)
    );
  }

  revalidatePath("/", "layout");
  return { success: true, message: "Item updated" };
}

// ---------- DELETE ----------
export async function deleteMenuItem({
  branchId,
  itemId,
}: {
  branchId: string;
  itemId: string;
}) {
  if (!isValidObjectId(itemId)) return { error: "Invalid item" };

  const membership = await requireBranchMember(branchId);
  if (!membership) return { error: "Not allowed" };

  await connectToDB();

  const item: any = await MenuItem.findOneAndDelete({ _id: itemId, branchId }).lean();
  if (!item) return { error: "Menu item not found" };

  if (item.image?.publicId) {
    await deleteCloudinaryImage(item.image.publicId).catch((err: any) =>
      console.error("Failed to clean up image:", err)
    );
  }

  revalidatePath("/", "layout");
  return { success: true, message: "Item deleted" };
}