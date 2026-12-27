import { Injectable, inject } from "@angular/core"
import { HttpClient } from "@angular/common/http"
import { Observable } from "rxjs"
import { apiUrl } from "../config/api"

import type { CartItem, ModifierItem } from "./cart"

export interface Customer {
    first_name:string,
    last_name:string,
    address:string,
    city:string,
    phone_number:string,
    message:string|null
}

export type PaymentMethod = "card"|"cash"

export interface OrderLinePayload {
    id:number,
    quantity:number,
    modifier_ids:number[],
    title:string,
    price:number,
    image:string
}

export interface OrderPayload {
    items:OrderLinePayload[],
    customer:Customer,
    coupon_code:string|null
}

export interface OrderResponse {
    success:boolean,
    message:string,
    url?:string,
    tracking_code?:string
}

export const TIP_ITEM_ID:number = -1 // Defines The Tip Item ID

// Function For Build The Order Payload
export function buildOrderPayload(
    items:CartItem[], 
    customer:Customer, 
    coupon_code:string|null, 
    tip_in_cents:number = 0
):OrderPayload {
    const lines:OrderLinePayload[] = items.map((one_item:CartItem) => ({
        id: one_item.id,
        quantity: one_item.quantity,
        modifier_ids: (one_item.selected_modifiers ?? []).map((one_selected_modifier:ModifierItem) => one_selected_modifier.id),
        title: one_item.title,
        price: one_item.price,
        image: one_item.image
    }))

    if(tip_in_cents > 0) {
        lines.push({ 
            id: TIP_ITEM_ID, 
            quantity: 1, 
            modifier_ids: [], 
            title: "Prepitné", 
            price: tip_in_cents, 
            image: "" 
        })
    }

    return { 
        items: lines, 
        customer, coupon_code 
    }
}

@Injectable({
    providedIn: "root"
})
export class Payment {
    private http:HttpClient = inject(HttpClient) // Gets The HTTP Client

    // Method For Create The Stripe Checkout Session
    createCheckoutSession(payload:OrderPayload):Observable<OrderResponse> {
        return this.http.post<OrderResponse>(apiUrl("create-checkout-session/"), payload)
    }

    // Method For Create The Cash On Delivery Order
    createCashOrder(payload:OrderPayload):Observable<OrderResponse> {
        return this.http.post<OrderResponse>(apiUrl("create-order/"), payload)
    }
}
