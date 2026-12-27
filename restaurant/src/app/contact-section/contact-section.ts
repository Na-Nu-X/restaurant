import { Component } from "@angular/core"
import { BRAND } from "../config/brand.config"
import { ContactForm } from "../contact-form/contact-form"
import { Map } from "../map/map"
import { OpeningHours } from "../shared/opening-hours/opening-hours"
import { SECTIONS } from "../shared/section-scroll"

import type { BrandConfig } from "../config/brand.config"

@Component({
    selector: "app-contact-section",
    imports: [ContactForm, Map, OpeningHours],
    templateUrl: "./contact-section.html",
    styleUrl: "./contact-section.scss"
})
export class ContactSection {
    readonly brand:BrandConfig = BRAND // Gets The Brand
    readonly section_id:"kontakt" = SECTIONS.contact // Gets The Section ID
}
