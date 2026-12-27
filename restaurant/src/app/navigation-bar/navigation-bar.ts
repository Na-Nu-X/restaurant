import {
  Component,
  DestroyRef,
  DOCUMENT,
  HostListener,
  afterNextRender,
  effect,
  inject,
  signal,
} from "@angular/core"

import { NavigationEnd, Router, RouterLink } from "@angular/router"
import { toSignal, takeUntilDestroyed } from "@angular/core/rxjs-interop"
import { filter } from "rxjs"
import { BRAND } from "../config/brand.config"
import { Cart } from "../services/cart"
import { Status } from "../services/status"
import { SECTIONS, SectionId, SectionScroll } from "../shared/section-scroll"
import { StatusBadge } from "../shared/status-badge/status-badge"

import type { StatusResponse } from "../services/status"
import type { BrandConfig } from "../config/brand.config"
import type { Signal, WritableSignal } from "@angular/core"

interface NavLink {
  id:SectionId,
  label:string,
  icon:string
}

@Component({
    selector: "app-navigation-bar",
    imports: [RouterLink, StatusBadge],
    templateUrl: "./navigation-bar.html",
    styleUrl: "./navigation-bar.scss"
})
export class NavigationBar {
    private cartService:Cart = inject(Cart) // Gets The Cart Service
    private sectionScroll:SectionScroll = inject(SectionScroll) // Gets The Section Scroll
    private router:Router = inject(Router) // Gets The Router
    private document:Document = inject(DOCUMENT) // Gets The Document

    readonly brand:BrandConfig = BRAND // Gets The Brand

    // Gets The Sections
    readonly sections:{
        readonly menu:"menu",
        readonly dailyMenu:"denne-menu",
        readonly contact:"kontakt"
    } = SECTIONS

    // Gets The Links
    readonly links:NavLink[] = [
        { id: SECTIONS.menu, label: "Ponuka", icon: "fa-solid fa-pizza-slice" },
        { id: SECTIONS.dailyMenu, label: "Denné menu", icon: "fa-solid fa-bowl-food" },
        { id: SECTIONS.contact, label: "Rezervácia", icon: "fa-solid fa-calendar-check" }
    ]

    readonly status:Signal<StatusResponse|null> = toSignal(inject(Status).status$, { initialValue: null }) // Gets The Restaurant Status (Open / Closed)
    readonly cart_count:Signal<number> = this.cartService.count // Gets The Cart Count

    readonly is_menu_open:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If The Mobile Menu Is Open
    readonly is_scrolled:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If The Page Is Scrolled

    constructor() {
        const destroy_reference:DestroyRef = inject(DestroyRef) // Gets The Destroy Reference

        effect(() => {
            this.document.documentElement.classList.toggle("is-scroll-locked", this.is_menu_open()) // Locks The Page Scroll While The Mobile Menu Is Open
        })

        // Closes The Mobile Menu After Every Navigation
        this.router.events.pipe(filter(
            event => event instanceof NavigationEnd), takeUntilDestroyed(destroy_reference)
        ).subscribe(() => this.closeMenu())

        afterNextRender(() => {
            this.onWindowScroll()
            const desktop_query:MediaQueryList = window.matchMedia("(min-width: 768px)") // Gets The Desktop Query
            const onChange = (event:MediaQueryListEvent):void => { if(event.matches) this.closeMenu() }

            desktop_query.addEventListener("change", onChange)
            destroy_reference.onDestroy(() => desktop_query.removeEventListener("change", onChange))
        })
    }

    // On Window Scroll Event
    @HostListener("window:scroll")
    onWindowScroll():void {
        this.is_scrolled.set(window.scrollY > 8) // Updates The Information If The Page Is Scrolled
    }

    // On Escape Key
    @HostListener("document:keydown.escape")
    onEscape():void {
        this.closeMenu() // Closes The Mobile Menu
    }

    // Method For Toggle The Mobile Menu
    toggleMenu():void {
        this.is_menu_open.update(is_open => !is_open) // Updates The Information If The Mobile Menu Is Open
    }

    // Method For Close The Mobile Menu
    closeMenu():void {
        this.is_menu_open.set(false) // Sets The Information That The Mobile Menu Isn't Open
    }

    // Method For Scroll To A Home Page Section
    go(id:SectionId, event?:Event):void {
        this.closeMenu() // Closes The Mobile Menu
        this.sectionScroll.go(id, event)
    }

    // On Logo Click Event
    onLogoClick():void {
        this.closeMenu() // Closes The Mobile Menu
        if(this.router.url.split(/[?#]/)[0] === "/") window.scrollTo({ top: 0 })
    }

    // Method For Open The Cart
    openCart():void {
        this.closeMenu() // Closes The Mobile Menu
        this.cartService.openCart() // Opens The Cart
    }
}
