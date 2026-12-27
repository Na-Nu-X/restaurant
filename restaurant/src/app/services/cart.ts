import { Injectable, computed, inject, signal } from "@angular/core"
import { Observable, Subject } from "rxjs"
import { HttpClient } from "@angular/common/http"
import { apiUrl } from "../config/api"

import type { Signal, WritableSignal } from "@angular/core"

export interface ModifierItem {
    id:number,
    title:string,
    extra_price:number
}

export interface ModifierGroup {
    id:number,
    title:string,
    is_multiple_choice:boolean,
    is_required:boolean,
    items:ModifierItem[]
}

export interface Allergen {
    number:number,
    name:string
}

export interface CartItem {
    id:number,
    title:string,
    description:string,
    category_id?:number|null,
    price:number,
    quantity:number,
    image:string,
    allergens:Allergen[],
    average_rating?:number,
    rating_amount?:number,
    modifier_groups?:ModifierGroup[],
    selected_modifiers?:ModifierItem[],
    line_key?:string
}

export const MAX_LINE_QUANTITY:number = 50 // Defines The Maximum Line Quantity

export interface ValidateCouponResponse {
    success:string,
    message:string,
    code?:string,
    discount_percent?:number
}

export interface CartTotals {
    subtotal:number,
    discount:number,
    items_total:number,
    tip:number,
    total:number
}

// Function For Apply The Discount
export function applyDiscount(price:number, discount_percent:number):number {
    return Math.floor((price * (100 - discount_percent) + 50) / 100)
}

// Calculates The Totals
export function calculateTotals(items:CartItem[], discount_percent:number = 0, tip_percent:number = 0):CartTotals {
    const subtotal:number = items.reduce((sum, item) => sum + item.price * item.quantity, 0) // Gets The Subtotal
    const items_total:number = items.reduce((sum, item) => sum + applyDiscount(item.price, discount_percent) * item.quantity, 0) // Gets The Items Total
    const tip:number = Math.round(items_total * tip_percent / 100) // Gets The Tip

    return { 
        subtotal, 
        discount: subtotal - items_total, 
        items_total, 
        tip, 
        total: items_total + tip 
    }
}

@Injectable({
    providedIn: "root"
})
export class Cart {
    private http:HttpClient = inject(HttpClient) // Gets The HTTP Client
    private readonly storage_key:string = "cart_items" // Local Storage Key Of The Cart

    readonly items:WritableSignal<CartItem[]> = signal<CartItem[]>(this.loadCartFromStorage()) // Gets The Cart Items
    readonly count:Signal<number> = computed<number>(() => this.items().reduce((sum:number, item:CartItem) => sum + item.quantity, 0)) // Gets The Count
    readonly subtotal:Signal<number> = computed<number>(() => this.items().reduce((sum:number, item:CartItem) => sum + item.price * item.quantity, 0)) // Gets The Subtotal
    readonly is_empty:Signal<boolean> = computed<boolean>(() => this.items().length === 0) // Checks If It Is Empty

    private open_requests:Subject<void> = new Subject<void>() // Gets The Open Requests

    open_requests$:Observable<void> = this.open_requests.asObservable() // Emits When Any Component Asks To Show The Cart

    // Method For Open The Cart Drawer
    openCart():void {
        this.open_requests.next()
    }

    // Method For Add A Dish To The Cart
    addToCart(dish:CartItem, selected_modifiers:ModifierItem[] = [], quantity:number = 1):void {
        const amount:number = Math.max(1, Math.floor(quantity)) // Gets The Amount
        const extra_price:number = selected_modifiers.reduce((sum, item) => sum + item.extra_price, 0) // Calculates The Extra Price
        const line_key:string = Cart.lineKey(dish.id, selected_modifiers) // Gets The Line Key

        const items:CartItem[] = this.items() // Gets The Items

        if(items.some((item:CartItem) => item.line_key === line_key)) {
            this.setItems(items.map(item => item.line_key === line_key ? { ...item, quantity: item.quantity + amount } : item)) // Updates The Cart
            return
        }

        const { 
            modifier_groups, 
            average_rating, 
            rating_amount, 
            ...dish_data 
        } = dish

        // Updates The Cart
        this.setItems([
            ...items, 
            
            {
                ...dish_data,
                price: dish.price + extra_price,
                quantity: amount,
                selected_modifiers: [...selected_modifiers],
                line_key
            }
        ])
    }

    // Method For Change The Quantity
    setQuantity(line_key:string, quantity:number):void {
        if(quantity <= 0) {
            this.remove(line_key) // Removes The Line
            return
        }

        // Updates The Cart
        this.setItems(this.items().map(
            (one_item:CartItem) => one_item.line_key === line_key ? { ...one_item, quantity: Math.min(quantity, MAX_LINE_QUANTITY) } : one_item)
        )
    }

    // Method For Remove The Line From The Cart
    remove(line_key:string):void {
        this.setItems(this.items().filter(item => item.line_key !== line_key)) // Updates The Cart
    }

    // Method For Restore The Line
    restoreLine(line:CartItem, index:number = this.items().length):void {
        if(!line.line_key || this.items().some(item => item.line_key === line.line_key)) return

        const items:CartItem[] = [...this.items()] // Gets The Cart Items
        items.splice(Math.min(index, items.length), 0, line)
        this.setItems(items) // Updates The Cart
    }

    // Method For Clear The Whole Cart
    clearCart():void {
        this.setItems([]) // Updates The Cart
    }

    // Creates The Line Key Of The Cart Item (For Example 12:3,7)
    static lineKey(dish_id:number, selected_modifiers:ModifierItem[]):string {
        return `${dish_id}:${selected_modifiers.map((one_selected_modifier:ModifierItem) => one_selected_modifier.id).sort((a:number, b:number) => a - b).join(",")}`
    }

    // Method For Update The Cart
    private setItems(items:CartItem[]):void {
        this.items.set(items) // Sets Items

        if(typeof window === "undefined") return

        if(items.length > 0) localStorage.setItem(this.storage_key, JSON.stringify(items)) // Stores The Item To The Local Storage
        else localStorage.removeItem(this.storage_key) // Removes The Item From The Local Storage
    }

    // Method For Load The Cart From The Local Storage
    private loadCartFromStorage():CartItem[] {
        if(typeof window === "undefined") return []

        try {
            const stored:unknown = JSON.parse(localStorage.getItem(this.storage_key) || "[]") // Gets The Stored Item From The Local Storage

            if(!Array.isArray(stored)) return []

            return (
                (stored as CartItem[]).filter(
                    one_item => one_item && typeof one_item.id === "number" && typeof one_item.price === "number"
                ).map(
                    one_item => {
                        const selected_modifiers:ModifierItem[] = Array.isArray(one_item.selected_modifiers) ? one_item.selected_modifiers : []

                        return { 
                            ...one_item, 
                            quantity: Math.max(1, one_item.quantity || 1), 
                            selected_modifiers, 
                            line_key: one_item.line_key ?? Cart.lineKey(one_item.id, selected_modifiers) 
                        }
                    }
                )
            )
        }

        catch {
            return []
        }
    }

    // Method For Validate The Applied Coupon
    validateCoupon(code:string):Observable<ValidateCouponResponse> {
        return this.http.post<ValidateCouponResponse>(apiUrl("validate-coupon/"), { code }) // Returns The Data
    }
}
