import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { connectToDB } from "@/utils/connectToDb";
import MenuItem from "@/utils/models/MenuItem";
import { deleteCloudinaryImage } from "@/utils/cloudinary";


//This is used only when a faild upload happens and we need to clean up the images that were uploaded but not used in any menu item.
export async function POST(req: Request) {
    try {
        const session: any = await getServerSession(authOptions);
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { publicIds } = await req.json();

        if (!Array.isArray(publicIds) || publicIds.length === 0) {
            return NextResponse.json({ success: true });
        }

        if (publicIds.length > 20) {
            return NextResponse.json({ error: "Too many images" }, { status: 400 });
        }

        await connectToDB();

        for (const id of publicIds) {
            // Only plain strings from our menu folder
            if (typeof id !== "string" || !id.startsWith("menu_items/")) continue;

            // Never delete an image that a menu item is still using
            const inUse = await MenuItem.exists({ "image.publicId": id });
            if (inUse) continue;

            await deleteCloudinaryImage(id).catch((err: any) =>
                console.error("Failed to delete image:", id, err)
            );
        }

        return NextResponse.json({ success: true }, { status: 200 });
    } catch (error) {
        console.error("Cloudinary cleanup error:", error);
        return NextResponse.json({ error: "Failed to clean up images" }, { status: 500 });
    }
}