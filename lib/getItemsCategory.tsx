import "server-only";
import { connectToDB } from "@/utils/connectToDb";
import MenuCategory from "@/utils/models/MenuCategory";
import { serialize } from "@/lib/get-current-branch";


export async function getCategoryItems({branchId}: {branchId: string}) {
    await connectToDB();
    const categories = await MenuCategory.find({branchId}).lean()

    return serialize(categories);
}