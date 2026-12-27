import { Component, inject } from "@angular/core"
import { BRAND, SocialNetwork, PaymentMethod } from "../config/brand.config"
import { OpeningHours } from "../shared/opening-hours/opening-hours"
import { SECTIONS, SectionId, SectionScroll } from "../shared/section-scroll"

import type { BrandConfig } from "../config/brand.config"

// Defines The Social Meta
const SOCIAL_META:Record<SocialNetwork, { icon:string, label:string }> = {
    instagram: { icon: "fa-brands fa-instagram", label: "Instagram" },
    facebook: { icon: "fa-brands fa-facebook", label: "Facebook" },
    tiktok: { icon: "fa-brands fa-tiktok", label: "TikTok" },
    x: { icon: "fa-brands fa-x-twitter", label: "X" },
    youtube: { icon: "fa-brands fa-youtube", label: "YouTube" }
}

// Defines The Payment Labels
const PAYMENT_LABELS:Record<PaymentMethod, string> = {
    visa: "Visa",
    mastercard: "Mastercard",
    amex: "American Express",
    discover: "Discover",
    diners_club: "Diners Club",
    jcb: "JCB"
}

@Component({
  selector: "app-footer",
  imports: [OpeningHours],
  templateUrl: "./footer.html",
  styleUrl: "./footer.scss"
})
export class Footer {
    private sectionScroll:SectionScroll = inject(SectionScroll) // Gets The Section Scroll

    readonly brand:BrandConfig = BRAND // Gets The Brand

    // Gets The Links
    readonly links:{ id:SectionId, label:string }[] = [
        { id: SECTIONS.menu, label: "Menu" },
        { id: SECTIONS.dailyMenu, label: "Denné menu" },
        { id: SECTIONS.contact, label: "Rezervácia a kontakt" }
    ]

    // Method For Scroll To A Home Page Section
    go(id:SectionId, event:Event):void {
        this.sectionScroll.go(id, event)
    }

    readonly year:number = new Date().getFullYear() // Gets The Year

    // Gets The Socials
    readonly socials:{
        icon:string,
        label:string,
        url:string
    }[] = (Object.entries(BRAND.social) as [SocialNetwork, string|undefined][]).filter(
        (entry:[SocialNetwork, string|undefined]):entry is [SocialNetwork, string] => !!entry[1]
    ).map(
        ([network, url]) => ({ url, ...SOCIAL_META[network] })
    )

    // Gets The Payments
    readonly payments:{
        src:string,
        label:string
    }[] = BRAND.paymentMethods.map((one_method:PaymentMethod) => ({
        src: `images/${one_method}.png`,
        label: PAYMENT_LABELS[one_method]
    }))
}
