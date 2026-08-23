import { createServer, type ServerResponse } from "node:http";
import { ZodError } from "zod";
import { signupRequest, registerLearner } from "./course_signup.js";
import { InfraiError } from "./infrai_email.js";

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/signup") {
    json(response, 404, { error: "route_not_found" });
    return;
  }

  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const input = signupRequest.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    json(response, 202, await registerLearner(input));
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError || error instanceof RangeError) {
      json(response, 400, { error: "invalid_signup", detail: String(error) });
      return;
    }
    if (error instanceof InfraiError) {
      json(response, error.status >= 400 && error.status < 500 ? error.status : 502, {
        error: error.code,
        detail: error.message,
      });
      return;
    }
    json(response, 500, { error: "internal_error" });
  }
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, () => console.log(`signup service listening on http://localhost:${port}`));
