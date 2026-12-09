import { httpServerHandler } from "cloudflare:node";
import app from "./app.js";

// Cloudflare Workers entry point. The Express app listens on a virtual port
// and httpServerHandler routes each incoming Worker request to it.
const PORT = 4000;

app.listen(PORT);

const apiHandler = httpServerHandler({ port: PORT });

export default {
    fetch(request, env, context) {
        if (new URL(request.url).pathname.startsWith("/api/")) {
            return apiHandler.fetch(request, env, context);
        }
        return env.ASSETS.fetch(request);
    }
};
