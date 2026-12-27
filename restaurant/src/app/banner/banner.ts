import { Component, computed, inject } from "@angular/core"
import { toSignal } from "@angular/core/rxjs-interop"
import { BRAND } from "../config/brand.config"
import { Status } from "../services/status"
import { SECTIONS, SectionId, SectionScroll } from "../shared/section-scroll"
import { StatusBadge } from "../shared/status-badge/status-badge"
import { bindShortWords } from "../shared/typography"

import type { BrandConfig } from "../config/brand.config"

@Component({
    selector: "app-banner",
    imports: [StatusBadge],
    templateUrl: "./banner.html",
    styleUrl: "./banner.scss"
})

export class Banner {
    private sectionScroll:SectionScroll = inject(SectionScroll)

    readonly brand:BrandConfig = BRAND // Gets The Brand

    // Gets The Hero
    readonly hero:{
        title:string,
        subtitle:string,
        image:string,
        imageSmall?:string|undefined,
        imageAlt:string,

        highlights:{
            icon:string,
            text:string
        }[]
    } = BRAND.hero

    readonly title:string = bindShortWords(BRAND.hero.title) // Gets The Title
    readonly subtitle:string = bindShortWords(BRAND.hero.subtitle) // Gets The Subtitle

    // Gets The Sections
    readonly sections:{
        readonly menu:"menu",
        readonly dailyMenu:"denne-menu",
        readonly contact:"kontakt"
    } = SECTIONS

    readonly status = toSignal(inject(Status).status$, { initialValue: null }) // Gets The Status (Open / Closed)

    // Gets The Primary Label
    readonly primary_label = computed<string>(() => {
        const s = this.status() // Gets The Status
        return s?.success && !s.is_open ? "Pozrieť ponuku" : "Objednať online"
    })

    // Method For Scroll To A Home Page Section
    go(id:SectionId, event:Event):void {
        this.sectionScroll.go(id, event)
    }
}
