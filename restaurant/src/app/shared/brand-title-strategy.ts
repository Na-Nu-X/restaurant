import { Injectable, inject } from "@angular/core"
import { Title } from "@angular/platform-browser"
import { RouterStateSnapshot, TitleStrategy } from "@angular/router"
import { BRAND } from "../config/brand.config"

// Page Titles
@Injectable({ providedIn: "root" })
export class BrandTitleStrategy extends TitleStrategy {
    private title:Title = inject(Title) // Gets The Title

    // Method For Update The Title
    override updateTitle(snapshot:RouterStateSnapshot):void {
        const page:string|undefined = this.buildTitle(snapshot) // Gets The Page
        this.title.setTitle(page ? `${page} | ${BRAND.name}` : BRAND.name)
    }
}
