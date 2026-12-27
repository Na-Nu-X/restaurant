import { APP_BASE_HREF } from "@angular/common"

import {
    AngularNodeAppEngine,
    createNodeRequestHandler,
    isMainModule,
    writeResponseToNodeResponse,
} from "@angular/ssr/node"

import express from "express"
import { join } from "node:path"

const browserDistFolder:string = join(import.meta.dirname, "../browser")

const app = express()
const angularApp:AngularNodeAppEngine = new AngularNodeAppEngine()

// Serves Static Files From /browser
app.use(
    express.static(browserDistFolder, {
        maxAge: "1y",
        index: false,
        redirect: false
    }),
)

// Handles All Other Requests By Rendering The Angular Application
app.use((req, res, next) => {
    angularApp.handle(req).then((response) =>
        response ? writeResponseToNodeResponse(response, res) : next()
    ).catch(next)
})

// Starts The Server If This Module Is The Main Entry Point, Or It Is Ran Via PM2
if(isMainModule(import.meta.url) || process.env["pm_id"]) {
    const port:string|4000 = process.env["PORT"] || 4000 // Gets The Port
    
    app.listen(port, (error:Error|undefined) => {
        if(error) {
            throw error
        }

        console.log(`Node Express server listening on http://localhost:${port}`)
    })
}

// Request Handler Used By The Angular CLI (For dev-server And During Build) Or Firebase Cloud Functions
export const reqHandler = createNodeRequestHandler(app)
