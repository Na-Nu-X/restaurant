import { RenderMode, ServerRoute } from "@angular/ssr"

export const serverRoutes: ServerRoute[] = [
    {
        path: "objednavka/:tracking_code",
        renderMode: RenderMode.Client
    },

    {
        path: "**",
        renderMode: RenderMode.Prerender
    }
]
