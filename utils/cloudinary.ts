import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

export function generateCloudinarySignature(folderName: string) {
    const timestamp = Math.round(new Date().getTime() / 1000);
    const signature = cloudinary.utils.api_sign_request(
        { timestamp, folder: folderName },
        process.env.CLOUDINARY_API_SECRET as string
    );
    return { timestamp, signature };
}

//The Delete Function
export async function deleteCloudinaryImage(publicId: string) {
    const result = await cloudinary.uploader.destroy(publicId, { invalidate: true });

    // "ok" = deleted, "not found" = already gone. Both mean the image no longer exists.
    if (result.result !== "ok" && result.result !== "not found") {
        throw new Error(`Cloudinary delete failed for ${publicId}: ${result.result}`);
    }

    if (result.result === "not found") {
        console.warn("Cloudinary image not found (already deleted or wrong ID):", publicId);
    }

    return result;
}