// lib/menu.ts
import "server-only";
import { connectToDB } from "@/utils/connectToDb";
import MenuItem from "@/utils/models/MenuItem";
import MenuCategory from "@/utils/models/MenuCategory";
import Zone from "@/utils/models/Zone";
import { serialize } from "@/lib/get-current-branch";

// Imported so Mongoose has these models registered before .populate() runs
void MenuCategory;
void Zone;

type GetMenuItemsOptions = {
  branchId: string;
  categoryId?: string;
  q?: string;
  page?: number;
  limit?: number;
};

export async function getMenuItems({
  branchId,
  categoryId,
  q,
  page = 1,
  limit = 10,
}: GetMenuItemsOptions) {
  await connectToDB();

  const currentPage = Math.max(1, Math.floor(page) || 1);
  const skip = (currentPage - 1) * limit;

  const filter: Record<string, unknown> = { branchId };
  if (categoryId) filter.categoryId = categoryId;
  if (q) filter.name = { $regex: q, $options: "i" };

  const [items, filteredTotal, totalItems] = await Promise.all([
    MenuItem.find(filter)
      .populate("categoryId", "name _id")
      .populate("zoneId", "name _id")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MenuItem.countDocuments(filter), // for pagination
    MenuItem.countDocuments({ branchId }), // for billing limits
  ]);

  return serialize({
    items,
    totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
    currentPage,
    totalItems,
  });
}