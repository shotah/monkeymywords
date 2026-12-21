import { json } from "@/lib/http";
import { jsonError, requireSessionUser } from "@/lib/access";
import { saveCompletedAttempt } from "@/lib/progress";
import { withApiRateLimit } from "@/lib/rate-limit";

type AttemptBody = {
  gameId?: unknown;
  lessonId?: unknown;
  direction?: unknown;
  startedAt?: unknown;
  words?: unknown;
};

async function postProgressAttempt(request: Request) {
  try {
    const session = await requireSessionUser(request);
    const body = (await request.json()) as AttemptBody;
    const saved = await saveCompletedAttempt({
      userId: session.id,
      gameId: body.gameId,
      lessonId: body.lessonId,
      direction: body.direction,
      startedAt: body.startedAt,
      words: body.words,
    });
    return json(saved, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withApiRateLimit(postProgressAttempt);
