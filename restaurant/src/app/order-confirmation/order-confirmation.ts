import { Component, OnInit, computed, inject, signal } from "@angular/core"
import { ActivatedRoute, RouterLink } from "@angular/router"
import { BRAND } from "../config/brand.config"
import { Cart } from "../services/cart"
import { Order, OrderDetails } from "../services/order"
import { PricePipe } from "../shared/price.pipe"

import type { BrandConfig } from "../config/brand.config"
import type { Signal, WritableSignal } from "@angular/core"

export type ConfirmationKind = "card" | "cash"

@Component({
    selector: "app-order-confirmation",
    imports: [RouterLink, PricePipe],
    templateUrl: "./order-confirmation.html",
    styleUrl: "./order-confirmation.scss"
})
export class OrderConfirmation implements OnInit {
    private route:ActivatedRoute = inject(ActivatedRoute) // Gets The Route
    private cartService:Cart = inject(Cart) // Gets The Cart Service
    private orderService:Order = inject(Order) // Gets The Order Service

    readonly brand:BrandConfig = BRAND // Gets The Brand
    readonly kind:ConfirmationKind = this.route.snapshot.data["kind"] === "cash" ? "cash" : "card" // Gets The Kind

    readonly tracking_code:WritableSignal<string|null> = signal<string|null>(null) // Gets The Tracking Code
    readonly order:WritableSignal<OrderDetails|null> = signal<OrderDetails|null>(null) // Gets The Order
    readonly copied:WritableSignal<boolean> = signal<boolean>(false) // Gets The Copied

    readonly title:Signal<string> = computed<string>(() => this.kind === "card" ? "Platba prebehla úspešne!" : "Objednávka je prijatá!") // Gets The Title
    readonly first_name:Signal<string|null> = computed<string|null>(() => this.order()?.first_name ?? null) // Gets The First Name

    // Method Which Executes In Beginning
    ngOnInit():void {
        this.cartService.clearCart() // Clears The Cart
        const code:string|null = this.route.snapshot.queryParamMap.get("code") // Gets The Code
        this.tracking_code.set(code ? code.toUpperCase() : null) // Sets The Tracking Code

        if(code) {
            this.orderService.getOrderStatus(code).subscribe({
                next:(response:{
                    success:string,
                    message:string,
                    order_details?:OrderDetails|undefined
                }) => { if(response?.success && response.order_details) this.order.set(response.order_details) },

                error:(error:any) => console.error(error)
            })
        }
    }

    // Method For Copy The Tracking Code To The Clipboard
    copyCode():void {
        const code:string|null = this.tracking_code() // Gets The Tracking Code
        
        if(!code || typeof navigator === "undefined" || !navigator.clipboard) return

        navigator.clipboard.writeText(code).then(() => {
            this.copied.set(true)
            setTimeout(() => this.copied.set(false), 2000)
        }).catch(() => { })
    }
}
