import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { generateCloudinarySignature } from "@/utils/cloudinary";

const ALLOWED_FOLDERS = ["menu_items"];

export async function POST(req: Request) {
    try {
        const session: any = await getServerSession(authOptions);
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { folder } = await req.json();
        if (!ALLOWED_FOLDERS.includes(folder)) {
            return NextResponse.json({ error: "Invalid folder" }, { status: 400 });
        }

        const { timestamp, signature } = generateCloudinarySignature(folder);

        return NextResponse.json({ timestamp, signature, folder }, { status: 200 });
    } catch (error) {
        console.error("Cloudinary sign error:", error);
        return NextResponse.json({ error: "Failed to sign upload" }, { status: 500 });
    }
}