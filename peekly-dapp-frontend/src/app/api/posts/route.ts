import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";
    const loggedInUserId = searchParams.get("userId"); // This will now be the wallet address
    const walletAddress = searchParams.get("walletAddress"); // New parameter for wallet address

    const skip = (page - 1) * limit;
    const whereClause: any = {}; // TODO: Find a more specific Prisma type for PostWhereInput
    
    // Filter by user ID if provided (for "My Posts" functionality)
    if (loggedInUserId) {
      whereClause.userId = loggedInUserId;
    }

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
            View: true,
            Like: true,
          },
        },
      },
      orderBy: {
        [sortBy]: sortOrder,
      },
      skip,
      take: limit,
    });

    console.log('Posts API - loggedInUserId:', loggedInUserId);
    console.log('Posts API - walletAddress:', walletAddress);
    
    // Use wallet address for like status if available, otherwise fall back to user ID
    const likeUserId = walletAddress || loggedInUserId;
    
    // Debug: Check if there are any like records for the current user
    if (likeUserId) {
      const userLikeCount = await prisma.like.count({
        where: { userId: likeUserId }
      });
      console.log(`Current user has ${userLikeCount} total likes (using ${likeUserId})`);
      
      // Check if there are any like records for posts in this batch
      const postIds = posts.map(p => p.id);
      const userLikesInBatch = await prisma.like.findMany({
        where: { 
          userId: likeUserId,
          postId: { in: postIds }
        },
        select: { postId: true, createdAt: true }
      });
      console.log(`Current user likes in this batch:`, userLikesInBatch);
    }
    
    const postsWithPurchaseInfo = await Promise.all(
      posts.map(async (post) => {
        const hasBought = likeUserId
          ? (await prisma.view.count({
              where: {
                userId: likeUserId,
                postId: post.id,
              },
            })) > 0
          : false;

        const distinctBuyers = await prisma.view.groupBy({
          by: ["userId"],
          where: {
            postId: post.id,
          },
        });
        const buyersCount = distinctBuyers.length;

        const isLiked = likeUserId
          ? (await prisma.like.count({
              where: {
                userId: likeUserId,
                postId: post.id,
              },
            })) > 0
          : false;
          
        console.log(`Post ${post.id} - isLiked: ${isLiked}, likeUserId: ${likeUserId}`);
        
        const likeCount = await prisma.like.count({
          where: {
            postId: post.id,
          },
        });


        // Sync the LikeCount field with the actual like count if they're different
        if (post.LikeCount !== likeCount) {
          console.log(`Syncing LikeCount for post ${post.id}: ${post.LikeCount} -> ${likeCount}`);
          await prisma.post.update({
            where: { id: post.id },
            data: { LikeCount: likeCount },
          });
        }

        const { _count, ...postWithoutCount } = post;

        return {
          ...postWithoutCount,
          hasBought,
          buyersCount,
          isLiked,
          likeCount,
        };
      })
    );

    // Get total count for pagination
    const totalCount = await prisma.post.count();
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      success: true,
      posts: postsWithPurchaseInfo,
      totalPages,
      currentPage: page,
      hasMore: page < totalPages,
    });
  } catch (error) {
    console.error("Error fetching posts:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch posts." },
      { status: 500 }
    );
  }
}
