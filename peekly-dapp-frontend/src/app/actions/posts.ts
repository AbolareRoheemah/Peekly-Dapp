"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "../../../lib/prisma";

export interface GetAllPostsParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: "createdAt" | "price" | "likeCount";
  sortOrder?: "asc" | "desc";
}

export interface PostWithUser {
  id: string;
  ipfs: string;
  description: string | null;
  price: number;
  creatorAddress: string | null;
  likeCount: number;
  createdAt: Date;
  updatedAt: Date;
  user: {
    id: string;
    username: string | null;
    address: string | null;
    profileImage: string | null;
  };
}

export interface GetAllPostsResponse {
  success: boolean;
  posts?: PostWithUser[];
  totalCount?: number;
  currentPage?: number;
  totalPages?: number;
  error?: string;
  message?: string;
}

export async function getAllPosts(
  params: GetAllPostsParams = {}
): Promise<GetAllPostsResponse> {
  try {
    const {
      page = 1,
      limit = 10,
      search = "",
      sortBy = "createdAt",
      sortOrder = "desc",
    } = params;

    // Calculate pagination
    const skip = (page - 1) * limit;
    const take = limit;

    // Build where clause for search
    const whereClause = search
      ? {
          OR: [
            { description: { contains: search, mode: "insensitive" as const } },
            { user: { username: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {};

    // Get total count for pagination
    const totalCount = await prisma.post.count({
      where: whereClause,
    });

    // Get posts with user information
    const posts = await prisma.post.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            address: true,
            profileImage: true,
          },
        },
        _count: {
          select: {
            Like: true,
          },
        },
      },
      orderBy: {
        [sortBy]: sortOrder,
      },
      skip,
      take,
    });

    const totalPages = Math.ceil(totalCount / limit);

    // Transform posts to include likeCount
    const postsWithLikeCount = posts.map(post => ({
      ...post,
      likeCount: post._count.Like,
    }));

    return {
      success: true,
      posts: postsWithLikeCount,
      totalCount,
      currentPage: page,
      totalPages,
      message: `Retrieved ${posts.length} posts successfully`,
    };
  } catch (error) {
    console.error("Failed to retrieve posts:", error);
    return {
      success: false,
      error: "Failed to retrieve posts from database",
    };
  }
}

export async function getPostById(
  postId: string
): Promise<GetAllPostsResponse> {
  try {
    if (!postId) {
      return {
        success: false,
        error: "Post ID is required",
      };
    }

    const post = await prisma.post.findUnique({
      where: { id: postId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            address: true,
            profileImage: true,
          },
        },
        _count: {
          select: {
            Like: true,
          },
        },
      },
    });

    if (!post) {
      return {
        success: false,
        error: "Post not found",
      };
    }

    return {
      success: true,
      posts: [{
        ...post,
        likeCount: post._count.Like,
      }],
      message: "Post retrieved successfully",
    };
  } catch (error) {
    console.error("Failed to retrieve post:", error);
    return {
      success: false,
      error: "Failed to retrieve post from database",
    };
  }
}

export async function getPostsByUser(
  userId: string,
  params: GetAllPostsParams = {}
): Promise<GetAllPostsResponse> {
  try {
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
      };
    }

    const {
      page = 1,
      limit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = params;

    const skip = (page - 1) * limit;
    const take = limit;

    // Get total count for pagination
    const totalCount = await prisma.post.count({
      where: { userId },
    });

    // Get posts by specific user
    const posts = await prisma.post.findMany({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            address: true,
            profileImage: true,
          },
        },
        _count: {
          select: {
            Like: true,
          },
        },
      },
      orderBy: {
        [sortBy]: sortOrder,
      },
      skip,
      take,
    });

    const totalPages = Math.ceil(totalCount / limit);

    // Transform posts to include likeCount
    const postsWithLikeCount = posts.map(post => ({
      ...post,
      likeCount: post._count.Like,
    }));

    return {
      success: true,
      posts: postsWithLikeCount,
      totalCount,
      currentPage: page,
      totalPages,
      message: `Retrieved ${posts.length} posts by user successfully`,
    };
  } catch (error) {
    console.error("Failed to retrieve user posts:", error);
    return {
      success: false,
      error: "Failed to retrieve user posts from database",
    };
  }
}

export async function likePost(postId: string, userId: string) {
  try {
    console.log("likePost called:", { postId, userId });
    
    // Ensure user exists in database (create if doesn't exist)
    await prisma.user.upsert({
      where: { id: userId },
      update: { address: userId }, // Update address if user exists
      create: {
        id: userId,
        address: userId,
      },
    });
    
    const isLiked = await prisma.like.findFirst({
      where: {
        userId: userId,
        postId: postId,
      },
    });

    console.log("Existing like found:", !!isLiked);

    if (isLiked) {
      console.log("Already liked, returning error");
      return {
        success: false,
        error: "You have already liked this post",
      };
    }
    // Update the LikeCount field in the Post table
    await prisma.like.create({
      data: {
        userId: userId,
        postId: postId,
      },
    });

    // Update the LikeCount field in the Post table
    await prisma.post.update({
      where: { id: postId },
      data: { LikeCount: { increment: 1 } },
    });

    revalidatePath("/");

    return {
      success: true,
      message: "Post liked!",
    };
  } catch (error) {
    console.error("Error liking matcha coin:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to like the post",
    };
  }
}

export async function unlikePost(postId: string, userId: string) {
  try {
    console.log("unlikePost called:", { postId, userId });
    
    // Ensure user exists in database (create if doesn't exist)
    await prisma.user.upsert({
      where: { id: userId },
      update: { address: userId }, // Update address if user exists
      create: {
        id: userId,
        address: userId,
      },
    });
    
    const existingLike = await prisma.like.findFirst({
      where: {
        userId: userId,
        postId: postId,
      },
    });

    console.log("Existing like found for unlike:", !!existingLike);

    if (!existingLike) {
      console.log("No existing like found, returning error");
      return {
        success: false,
        error: "You haven't liked this post",
      };
    }

    await prisma.like.delete({
      where: {
        id: existingLike.id,
      },
    });

    // Update the LikeCount field in the Post table
    await prisma.post.update({
      where: { id: postId },
      data: { LikeCount: { decrement: 1 } },
    });

    revalidatePath("/");

    return {
      success: true,
      message: "Post unliked!",
    };
  } catch (error) {
    console.error("Error unliking the post:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to unlike the post",
    };
  }
}

export interface CreatePostData {
  userId: string;
  ipfs: string;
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

    revalidatePath("/");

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