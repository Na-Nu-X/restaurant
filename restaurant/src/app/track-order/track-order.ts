import { Component, DestroyRef, computed, inject, signal } from "@angular/core"
import { ActivatedRoute, Router, RouterLink } from "@angular/router"
import { takeUntilDestroyed } from "@angular/core/rxjs-interop"
import { HttpErrorResponse } from "@angular/common/http"
import { BRAND, BrandConfig } from "../config/brand.config"
import { Order, OrderDetails, OrderStatus, OrderedItem } from "../services/order"
import { PricePipe } from "../shared/price.pipe"
import { Toast } from "../shared/toast/toast.service"

import type { Signal, WritableSignal } from "@angular/core"

type LoadState = "loading"|"ready"|"not-found"|"error"

interface StatusCopy {
    title:string,
    text:string,
    tone:"primary"|"success"|"danger"|"warning"
}

const REFRESH_INTERVAL:number = 30_000 // Defines The Refresh Interval In Seconds (Checks For Status Changes Every 30 Seconds)
const ACTIVE_STATUSES:OrderStatus[] = ["PENDING", "PAID", "PREPARING", "DELIVERING"] // Defines The Active Statuses

// Defines The Progress Steps
export const PROGRESS_STEPS:{ label:string, icon:string }[] = [
    { label: "Prijatá", icon: "fa-solid fa-receipt" },
    { label: "Pripravujeme", icon: "fa-solid fa-fire-burner" },
    { label: "Na ceste", icon: "fa-solid fa-motorcycle" },
    { label: "Doručená", icon: "fa-solid fa-house" }
]

// Function For Get The Current Progress Step (-1 For Cancelled Orders)
export function progressStep(status:OrderStatus):number {
    switch(status) {
        case "PENDING":
        case "PAID": return 0
        case "PREPARING": return 1
        case "DELIVERING": return 2
        case "COMPLETED": return 3
        default: return -1
    }
}

@Component({
    selector: "app-track-order",
    imports: [RouterLink, PricePipe],
    templateUrl: "./track-order.html",
    styleUrl: "./track-order.scss"
})
export class TrackOrder {
    private orderService:Order = inject(Order) // Gets The Order Service
    private router:Router = inject(Router) // Gets The Router
    private toast:Toast = inject(Toast) // Gets The Toast
    private refresh_timer?:ReturnType<typeof setInterval> // Gets The Refresh Timer

    readonly brand:BrandConfig = BRAND // Gets The Brand

    // Gets The Steps
    readonly steps:{
        label:string,
        icon:string
    }[] = PROGRESS_STEPS

    readonly stars:number[] = [1, 2, 3, 4, 5] // Gets The Stars

    readonly state:WritableSignal<LoadState> = signal<LoadState>("loading") // Gets The State
    readonly tracking_code:WritableSignal<string> = signal<string>("") // Gets The Tracking Code
    readonly order:WritableSignal<OrderDetails|null> = signal<OrderDetails|null>(null) // Gets The Order
    readonly code_input:WritableSignal<string> = signal<string>("") // Gets The Code Input

    readonly ratings:WritableSignal<Record<number, number>> = signal<Record<number, number>>({}) // Gets The Ratings
    readonly sending_rating:WritableSignal<boolean> = signal<boolean>(false) // Gets The Sending Rating
    readonly rating_sent:WritableSignal<boolean> = signal<boolean>(false) // Gets The Rating Sent

    // Gets The Step
    readonly step:Signal<number> = computed<number>(() => {
        const order:OrderDetails|null = this.order() // Gets The Order
        return order ? progressStep(order.status) : -1
    })

    readonly is_active:Signal<boolean> = computed<boolean>(() => ACTIVE_STATUSES.includes(this.order()?.status as OrderStatus)) // Checks If The Order Is Active

    // Gets The Created Order
    readonly created:Signal<string> = computed<string>(() => {
        const order:OrderDetails|null = this.order() // Gets The Order
        if(!order) return ""

        return new Intl.DateTimeFormat(
            BRAND.locale, 
            
            { 
                day: "numeric", 
                month: "numeric", 
                hour: "2-digit", 
                minute: "2-digit" 
            }
        ).format(new Date(order.creation_time))
    })

    readonly copy = computed<StatusCopy|null>(() => {
        const order:OrderDetails|null = this.order() // Gets The Order

        if(!order) return null

        switch(order.status) {
            case "PENDING": 
                return { 
                    title: "Čakáme na potvrdenie platby", 
                    text: "Ak ste platbu nedokončili, objednávka sa po chvíli automaticky zruší.", 
                    tone: "warning" 
                }

            case "PAID": 
                return { 
                    title: "Objednávka je zaplatená", 
                    text: "Hneď ako ju kuchyňa prevezme, pustíme sa do varenia.", 
                    tone: "primary" 
                }

            case "PREPARING": 
                return { 
                    title: "Pripravujeme vaše jedlo", 
                    text: "Kuchári sa už pustili do práce.", 
                    tone: "primary" 
                }

            case "DELIVERING": 
                return { 
                    title: "Objednávka je na ceste", 
                    text: `Kuriér smeruje na adresu ${order.address}, ${order.city}.`, 
                    tone: "primary" 
                }

            case "COMPLETED": 
                return { 
                    title: "Objednávka bola doručená", 
                    text: "Dobrú chuť! Budeme radi, ak nám dáte vedieť, ako vám chutilo.", 
                    tone: "success" 
                }

            case "CANCELLED": 
                return { 
                    title: "Objednávka bola zrušená", 
                    text: `Ak ide o omyl, zavolajte nám na ${BRAND.contact.phoneDisplay}.`, 
                    tone: "danger" 
                }
        }
    })

    // One Rating Row Per Dish
    readonly rateable:Signal<OrderedItem[]> = computed<OrderedItem[]>(() => {
        const seen:Set<number> = new Set<number>() // Gets The Seen

        return (this.order()?.items ?? []).filter((one_item:OrderedItem) => {
            if(one_item.dish_id === null || seen.has(one_item.dish_id)) return false
            seen.add(one_item.dish_id) // Adds The Seen Dish
            return true
        })
    })

    readonly has_rating:Signal<boolean> = computed<boolean>(() => Object.keys(this.ratings()).length > 0)

    constructor() {
        const route:ActivatedRoute = inject(ActivatedRoute) // Gets The Route
        const destroy_reference:DestroyRef = inject(DestroyRef)

        // Reloads When The Code In The URL Changes (e.g. After Entering Another Code)
        route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
            const code:string = (params.get("tracking_code") ?? "").toUpperCase() // Gets The Code

            this.tracking_code.set(code) // Sets The Tracking Code
            this.code_input.set("") // Sets The Code Input
            this.order.set(null) // Sets The Order
            this.rating_sent.set(false) // Sets The Rating Sent
            this.load() // Loads The Order
        })

        destroy_reference.onDestroy(() => this.stopRefresh()) // Stops The Refresh
    }

    // Method For Load The Order
    load(silent:boolean = false):void {
        const code:string = this.tracking_code() // Gets The Code

        if(!code) { 
            this.state.set("not-found") // Sets The Not Found State
            return 
        }

        if(!silent) this.state.set("loading") // Sets The Loading State

        this.orderService.getOrderStatus(code).subscribe({
            next:(response:{
                success:string,
                message:string,
                order_details?:OrderDetails|undefined
            }) => {
                if(response?.success && response.order_details) {
                    this.setOrder(response.order_details)
                    this.state.set("ready") // Sets The Ready State
                }

                else if(!silent) {
                    this.state.set("not-found") // Sets The Not Found State
                }
            },

            error:(error:HttpErrorResponse) => {
                if(silent) return
                this.state.set(error.status === 404 ? "not-found" : "error") // Sets The State
            }
        })
    }

    private setOrder(order:OrderDetails):void {
        const previous:OrderStatus|undefined = this.order()?.status // Gets The Previous Order Status

        this.order.set(order) // Sets The Order

        if(!previous || previous !== order.status) {
            const saved:Record<number, number> = {} // Gets The Saved
            order.items.forEach((one_item:OrderedItem) => { if(one_item.dish_id !== null && one_item.rating) saved[one_item.dish_id] = one_item.rating })
            
            // Sets The Ratings
            this.ratings.set({ 
                ...saved, 
                ...this.ratings() 
            })
        }

        if(previous && previous !== order.status) this.toast.show(`Stav objednávky: ${this.copy()?.title}`)

        if(ACTIVE_STATUSES.includes(order.status)) this.startRefresh() // Starts The Refresh
        else this.stopRefresh() // Stops The Refresh
    }

    // Method For Start The Refresh
    private startRefresh():void {
        if(this.refresh_timer || typeof window === "undefined") return
        this.refresh_timer = setInterval(() => this.load(true), REFRESH_INTERVAL) // Sets The Refresh Timer
    }

    // Method For Stop The Refresh
    private stopRefresh():void {
        clearInterval(this.refresh_timer) // Clears The Interval
        this.refresh_timer = undefined // Sets The Refresh Timer
    }

    // Method For Find The Order
    findOrder():void {
        const code:string = this.code_input().trim().toUpperCase() // Gets The Code
        if(code) this.router.navigate(["/objednavka", code]) // Redirects To The Order Page
    }

    // Method For Rate
    rate(dish_id:number, stars:number):void {
        this.ratings.update(ratings => ({ ...ratings, [dish_id]: stars })) // Updates The Ratings
        this.rating_sent.set(false) // Sets The Ratig Sent
    }

    // Method For Send The Rating
    sendRating():void {
        // Gets All Ratings
        const all_ratings:{
            dish_id:number,
            rating:number
        }[] = Object.entries(this.ratings()).map(([dish_id, rating]) => ({ dish_id: Number(dish_id), rating }))

        if(all_ratings.length === 0 || this.sending_rating()) return

        this.sending_rating.set(true) // Sets The Sending Rating

        // Sends The Rating
        this.orderService.sendRating(this.tracking_code(), all_ratings).subscribe({
            next:(response:{
                success:string
                message:string
            }) => {
                this.sending_rating.set(false) // Sets The Sending Rating

                if(response?.success) {
                    this.rating_sent.set(true) // Sets The Rating Sent
                    this.toast.success("Ďakujeme za vaše hodnotenie!") // Sets The Toast
                }

                else {
                    this.toast.error(response?.message || "Hodnotenie sa nepodarilo odoslať.") // Sets The Toast
                }
            },

            error:(error:HttpErrorResponse) => {
                this.sending_rating.set(false) // Sets The Sending Rating
                this.toast.error(error.error?.message || "Pri odosielaní hodnotenia došlo k chybe.") // Sets The Toast
            }
        })
    }
}
