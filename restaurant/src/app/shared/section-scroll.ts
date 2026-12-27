import { ApplicationRef, Injectable, inject, DOCUMENT } from "@angular/core"
import { Router } from "@angular/router"

// Defines The Sections
export const SECTIONS:{
    readonly menu:string,
    readonly dailyMenu:string,
    readonly contact:string
} = {
    menu: "menu",
    dailyMenu: "denne-menu",
    contact: "kontakt"
} as const

export type SectionId = typeof SECTIONS[keyof typeof SECTIONS]

@Injectable({ providedIn: "root" })
export class SectionScroll {
    private router:Router = inject(Router) // Gets The Router
    private document:Document = inject(DOCUMENT) // Gets The Document
    private app_reference:ApplicationRef = inject(ApplicationRef) // Gets The App Reference

    // Method For Scroll
    go(id:SectionId, event?:Event):void {
        event?.preventDefault()

        const element:HTMLElement|null = this.document.getElementById(id) // Gets The Element

        if(element) {
            element.scrollIntoView({ block: "start" })
            return
        }

        this.router.navigate(["/"], { fragment: id })
    }

    // Scrolls To The Section From The URL Fragment (For Example "/#menu")
    scrollToFragment(fragment:string|null):void {
        if(!fragment) return

        this.app_reference.whenStable().then(() => {
            requestAnimationFrame(() => this.document.getElementById(fragment)?.scrollIntoView({ block: "start" }))
        })
    }
}
