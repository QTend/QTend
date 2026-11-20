import MenuTable from "@/components/userAdmin/ui/MenuTable";
import { getCurrentBranch } from "@/lib/get-current-branch";
import { getCategoryItems } from "@/lib/getItemsCategory";
import { getMenuItems } from "@/lib/menu";
import { CategoryProps } from "@/types/MenuCategoyType";
import { MenuItem } from "@/types/MenuItemType";
import { notFound } from "next/navigation";


export default async function Menu({
    params
}:
{
    params: Promise<{branchSlug: string}>
}) {
    const { branchSlug } = await params;
    const current = await getCurrentBranch(branchSlug);
    if (!current) notFound();

    const[data, categories] = await Promise.all([
        getMenuItems({branchId: String(current.branch._id)}),
        getCategoryItems({branchId: String(current.branch._id)})
    ]);
  
    return <MenuTable menuItems={data.items as unknown as MenuItem[]} menuCategories={categories as CategoryProps[]} />
}   