import { Component } from "@angular/core"
import { DomSanitizer, SafeResourceUrl } from "@angular/platform-browser"
import { BRAND } from "../config/brand.config"

@Component({
  selector: "app-map",
  imports: [],
  templateUrl: "./map.html",
  styleUrl: "./map.scss"
})
export class Map {
    readonly map_url:SafeResourceUrl // Gets The Map URL
    readonly map_title:string = `Mapa – ${BRAND.address.street}, ${BRAND.address.city}` // Gets The Map Title

    constructor(sanitizer:DomSanitizer) {
        this.map_url = sanitizer.bypassSecurityTrustResourceUrl(BRAND.address.mapEmbedUrl) // Sets The Map URL
    }
}
