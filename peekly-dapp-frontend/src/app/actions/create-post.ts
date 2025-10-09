"use server";
import { prisma } from "../../../lib/prisma";

export interface FileUploadData {
  fileData: string; // Base64 encoded file data
  description: string;
  price: number;
  userId: string; // Add userId to identify the user creating the post
  creatorAddress?: string; // Optional creator address
  ipfs: string;
}

export interface CreatePostData {
  userId: string;
  ipfs: string; // This will store the filecoinId
  description: string;
  price: number;
  creatorAddress?: string;
}

export async function createPost(data: CreatePostData) {
  try {
    // First verify the user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: data.userId },
    });

    if (!existingUser) {
      return {
        success: false,
        error: `User with ID ${data.userId} not found in database`,
      };
    }

    const post = await prisma.post.create({
      data: {
        userId: data.userId,
        ipfs: data.ipfs,
        description: data.description,
        price: data.price,
        creatorAddress: data.creatorAddress,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            address: true,
          },
        },
      },
    });

    return {
      success: true,
      post,
      message: "Post created successfully!",
    };
  } catch (error) {
    console.error("Failed to create post:", error);

    if (error instanceof Error) {
      if (error.message.includes("Foreign key constraint")) {
        return {
          success: false,
          error:
            "User not found in database. Please sign out and sign in again.",
        };
      }
    }

    return {
      success: false,
      error: "Failed to create post in database",
    };
  }
}
