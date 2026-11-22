import MenuTable from "@/components/userAdmin/ui/MenuTable";
import { getCurrentBranch } from "@/lib/get-current-branch";
import { getCategoryItems } from "@/lib/getItemsCategory";
import { getMenuItems } from "@/lib/menu";
import { BranchProps } from "@/types/BranchType";
import { CategoryProps } from "@/types/MenuCategoyType";
import { MenuItem } from "@/types/MenuItemType";
import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";


export default async function Menu({
    params,
    searchParams
}:
{
    params: Promise<{branchSlug: string}>,
    searchParams: Promise<{ page?: string; category?: string; q?: string }>;}) {
    const { branchSlug } = await params;
    const { page, category, q } = await searchParams

    // Only use the category if it's a valid ID
    const categoryId = category && isValidObjectId(category) ? category : undefined;

    const current = await getCurrentBranch(branchSlug);
    if (!current) notFound();

    const[data, categories] = await Promise.all([
        
        getMenuItems({
            branchId: String(current.branch._id),
            page: Number(page) || 1,
            categoryId,
            q
        }),
        getCategoryItems({branchId: String(current.branch._id)})
    ]);
  
    return <MenuTable 
        branch={current.branch as BranchProps}
        menuItems={data.items as unknown as MenuItem[]} 
        menuCategories={categories as CategoryProps[]} 
        currentPage={Number(page) || 1} 
        totalPages={data.totalPages}
        totalItems={data.totalItems || 0}
        categoryId={categoryId ?? ""}
        search={q ?? ""}
        />
}   