"use server";

import { prisma } from "../../../lib/prisma";

export async function getUserProfile(userId: string) {
  try {
    console.log("getUserProfile called:", { userId });
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        address: true,
        profileImage: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    
    if (!user) {
      return { success: false, error: "User not found" };
    }
    
    console.log("User profile retrieved successfully:", user);
    return { success: true, user };
  } catch (error) {
    console.error("Failed to get user profile:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateUserProfile(userId: string, username: string, profileImageUrl?: string) {
  try {
    console.log("updateUserProfile called:", { userId, username, profileImageUrl });
    
    const updateData: any = { username };
    if (profileImageUrl) {
      updateData.profileImage = profileImageUrl;
    }
    
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
    
    console.log("User profile updated successfully:", updatedUser);
    return { success: true, user: updatedUser };
  } catch (error) {
    console.error("Failed to update user profile:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function uploadProfileImage(file: File) {
  try {
    console.log("uploadProfileImage called:", { fileName: file.name, fileSize: file.size, fileType: file.type });
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      return {
        success: false,
        error: "Only image files are allowed for profile pictures",
      };
    }
    
    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      return {
        success: false,
        error: "File size must be less than 5MB",
      };
    }
    
    // Convert file to base64 for storage
    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const dataUrl = `data:${file.type};base64,${base64}`;
    
    // For now, we'll store the image as a data URL directly in the database
    // In production, you would upload to a proper storage service like:
    // - AWS S3
    // - Cloudinary
    // - IPFS/Pinata
    // - Vercel Blob Storage
    
    console.log("Profile image uploaded successfully as data URL");
    return { success: true, imageUrl: dataUrl };
  } catch (error) {
    console.error("Failed to upload profile image:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to upload image",
    };
  }
}
