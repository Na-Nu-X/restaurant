import {
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from "@angular/core"

import { HttpErrorResponse } from "@angular/common/http"
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop"
import { BRAND } from "../config/brand.config"
import { Cart, CartItem, MAX_LINE_QUANTITY, calculateTotals } from "../services/cart"
import { Customer, Payment, PaymentMethod, buildOrderPayload } from "../services/payment"
import { Status } from "../services/status"
import { PricePipe } from "../shared/price.pipe"
import { SECTIONS, SectionScroll } from "../shared/section-scroll"

import type { OrderPayload, OrderResponse } from "../services/payment"
import type { Signal, WritableSignal } from "@angular/core"
import type { StatusResponse } from "../services/status"
import type { CartTotals, ModifierItem, ValidateCouponResponse } from "../services/cart"
import type { Observable } from "rxjs"

type Step = "cart" | "details"
type CustomerField = Exclude<keyof Customer, "message">

const CUSTOMER_STORAGE_KEY:string = "customer" // Defines The Customer Storage Key
const PHONE_PATTERN:RegExp = /^\+?[0-9][0-9 ()/-]{7,}$/ // Defines The Phone Pattern

// Defines The Empty Customer
const EMPTY_CUSTOMER:Customer = { 
    first_name: "", 
    last_name: "", 
    address: "", 
    city: "", 
    phone_number: "", 
    message: null 
}

// Validates The Customer
export function validateCustomer(customer:Customer):Partial<Record<CustomerField, string>> {
    const errors:Partial<Record<CustomerField, string>> = {} // Stores The Errors

    if(!customer.first_name.trim()) errors.first_name = "Zadajte meno." // Sets The Error
    if(!customer.last_name.trim()) errors.last_name = "Zadajte priezvisko." // Sets The Error
    if(!customer.address.trim()) errors.address = "Zadajte ulicu a číslo domu." // Sets The Error
    if(!customer.city.trim()) errors.city = "Zadajte mesto." // Sets The Error

    if(!customer.phone_number.trim()) errors.phone_number = "Zadajte telefónne číslo." // Sets The Error
    else if(!PHONE_PATTERN.test(customer.phone_number.trim())) errors.phone_number = "Zadajte platné telefónne číslo, napr. +421 900 123 456." // Sets The Error

    return errors // Returns The Errors
}

@Component({
    selector: "app-cart-drawer",
    imports: [PricePipe],
    templateUrl: "./cart-drawer.html",
    styleUrl: "./cart-drawer.scss"
})
export class CartDrawer {
    private cartService:Cart = inject(Cart)
    private paymentService:Payment = inject(Payment)
    private sectionScroll:SectionScroll = inject(SectionScroll)
    private document:Document = inject(DOCUMENT)
    private dialog:Signal<ElementRef<HTMLDialogElement>> = viewChild.required<ElementRef<HTMLDialogElement>>("dialog")

    readonly tip_options:number[] = BRAND.checkout.tipOptions // Gets The Tip Options
    readonly max_quantity:number = MAX_LINE_QUANTITY // Gets The Maximum Quantity

    readonly items:WritableSignal<CartItem[]> = this.cartService.items
    readonly count:Signal<number> = this.cartService.count
    readonly status:Signal<StatusResponse|null> = toSignal(inject(Status).status$, { initialValue: null })

    readonly is_open:WritableSignal<boolean> = signal<boolean>(false) // Drawer Visibility

    // Stores The Last Removed Item
    readonly last_removed:WritableSignal<{
        item:CartItem,
        index:number
    }|null> = signal<{ item:CartItem, index:number }|null>(null)

    private undo_timer?:ReturnType<typeof setTimeout>
    readonly step:WritableSignal<Step> = signal<Step>("cart")

    readonly coupon_input:WritableSignal<string> = signal<string>("") // Gets The Coupon Input

    // Gets The Coupon
    readonly coupon:WritableSignal<{
        code:string,
        discount_percent:number
    }|null> = signal<{ code:string, discount_percent:number }|null>(null)

    // Gets The Coupon Message
    readonly coupon_message:WritableSignal<{
        text:string,
        tone:"success"|"error"
    }|null> = signal<{ text:string, tone:"success"|"error" }|null>(null)

    readonly coupon_loading:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If The Coupon Is Loading

    readonly customer:WritableSignal<Customer> = signal<Customer>({ ...EMPTY_CUSTOMER }) // Gets The Customer
    readonly touched:WritableSignal<Set<CustomerField>> = signal<Set<CustomerField>>(new Set()) // Gets The Touched
    readonly submitted:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If It Is Submitted
    readonly payment_method:WritableSignal<PaymentMethod> = signal<PaymentMethod>("card") // Gets The Payment Method
    readonly tip_percent:WritableSignal<number> = signal<number>(BRAND.checkout.defaultTipPercent) // Gets The Tip Percent
    readonly submitting:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If It Is Submitting
    readonly server_error:WritableSignal<string|null> = signal<string|null>(null) // Gets The Server Error

    readonly errors:Signal<Partial<Record<CustomerField, string>>> = computed(() => validateCustomer(this.customer())) // Gets The Errors
    readonly is_form_valid:Signal<boolean> = computed<boolean>(() => Object.keys(this.errors()).length === 0) // Checks If The Form Is Valid

    readonly effective_tip:Signal<number> = computed<number>(() => this.step() === "details" && this.payment_method() === "card" ? this.tip_percent() : 0) // Gets The Effective Tip
    readonly totals:Signal<CartTotals> = computed(() => calculateTotals(this.items(), this.coupon()?.discount_percent ?? 0, this.effective_tip())) // Gets The Totals

    // Checks If The Restaurant Is Closed
    readonly is_closed:Signal<boolean> = computed<boolean>(() => {
        const status:StatusResponse|null = this.status() // Gets The Status
        return !!status?.success && !status.is_open
    })

    // Gets The Closed Message
    readonly closed_message:Signal<string> = computed<string>(() => {
        const status = this.status() // Gets The Status

        if(status?.next_open) return `Momentálne máme zatvorené. Objednávky prijímame od ${status.next_open}.`
        return "Momentálne máme zatvorené. Košík si ponecháme, objednávku dokončíte, keď otvoríme."
    })

    readonly submit_label:Signal<string> = computed<string>(() => this.payment_method() === "card" ? "Zaplatiť kartou" : "Objednať na dobierku") // Gets The Submit Label

    constructor() {
        this.cartService.open_requests$.pipe(takeUntilDestroyed()).subscribe(() => this.open())

        effect(() => {
            const is_open:boolean = this.is_open() // Checks If The Restaurant Is Open
            const dialog:HTMLDialogElement = this.dialog().nativeElement // Gets The Dialog

            untracked(() => {
                if(is_open && !dialog.open) dialog.showModal() // Shows The Dialog
                if(!is_open && dialog.open) dialog.close() // Closes The Dialog
                this.document.documentElement.classList.toggle("is-scroll-locked", is_open)
            })
        })

        effect(() => {
            if(this.items().length === 0) untracked(() => this.step.set("cart")) // Shows The Cart's First Step
        })

        inject(DestroyRef).onDestroy(() => this.document.documentElement.classList.remove("is-scroll-locked"))
    }

    // Method For Open The Cart
    open():void {
        this.step.set("cart") // Shows The Cart's First Step
        this.server_error.set(null) // Removes The Server Error
        this.customer.set(this.loadCustomer()) // Sets The Customer
        this.is_open.set(true) // Opens The Cart
    }

    // Method For Close The Cart
    close():void {
        this.is_open.set(false) // Closes The Cart
    }

    // On Dialog Click Event
    onDialogClick(event:MouseEvent):void {
        if(event.target === this.dialog().nativeElement) this.close() // Closes When Clicking The Backdrop
    }

    // On Cancel Event
    onCancel(event:Event):void {
        event.preventDefault() // Prevents The Default Behaviour
        if(this.step() === "details" && !this.submitting()) this.step.set("cart") // Shows The Cart's First Step
        else this.close() // Closes The Cart
    }

    // Browse Menu Event
    browseMenu():void {
        this.close() // Closes The Cart
        this.sectionScroll.go(SECTIONS.menu) // Scrolls To The Menu
    }

    // Method For Go To Details
    goToDetails():void {
        if(this.items().length === 0) return
        this.server_error.set(null) // Removes The Server Error
        this.step.set("details") // Shows The Cart's Details
    }

    // Method For Go Back To Cart
    backToCart():void {
        this.step.set("cart") // Shows The Cart's First Step
    }

    // Method For Change The Quantity
    changeQuantity(item:CartItem, delta:number):void {
        this.cartService.setQuantity(item.line_key!, item.quantity + delta) // Sets The Quantity
    }

    // Method For Remove The Line
    remove(item:CartItem):void {
        const index:number = this.items().indexOf(item) // Gets The Index

        this.cartService.remove(item.line_key!) // Removes The Item
        this.last_removed.set({ item, index }) // Sets The Last Removed Item

        clearTimeout(this.undo_timer) // Clears The Undo Timer
        this.undo_timer = setTimeout(() => this.last_removed.set(null), 6000) // Sets The Undo Timer
    }

    // Method For Undo The Remove Of The Item
    undoRemove():void {
        // Gets The Removed Item
        const removed:{
            item:CartItem,
            index:number
        }|null = this.last_removed()

        if(!removed) return

        this.cartService.restoreLine(removed.item, removed.index) // Restores The Line
        this.last_removed.set(null) // Removes The Last Removed Item
    }

    // Method For Get The Options Label
    optionsLabel(item:CartItem):string {
        return (item.selected_modifiers ?? []).map((one_modifier:ModifierItem) => one_modifier.title).join(", ")
    }

    // Method For Apply The Coupon
    applyCoupon():void {
        const code:string = this.coupon_input().trim() // Gets The Code

        if(!code || this.coupon_loading()) return

        this.coupon_loading.set(true) // Sets The Information That The Coupon Is Loading

        // Validates The Coupon
        this.cartService.validateCoupon(code).subscribe({
            next:(response:ValidateCouponResponse) => {
                this.coupon_loading.set(false) // Sets The Information That The Coupon Isn't Loading

                if(response?.success && response.code && response.discount_percent) {
                    // Sets The Coupon
                    this.coupon.set({ 
                        code: response.code, 
                        discount_percent: response.discount_percent 
                    })

                    // Sets The Coupon Message
                    this.coupon_message.set({ 
                        text: `Kupón ${response.code} uplatnený (−${response.discount_percent} %).`, 
                        tone: "success" 
                    })
                }

                else {
                    this.coupon.set(null) // Removes The Coupon

                    // Sets The Coupon Message
                    this.coupon_message.set({ 
                        text: response?.message || "Kupón nie je platný.", 
                        tone: "error" 
                    })
                }
            },

            error:(error:HttpErrorResponse) => {
                this.coupon_loading.set(false) // Sets The Information That The Coupon Isn't Loading
                this.coupon.set(null) // Removes The Coupon

                // Sets The Coupon Message
                this.coupon_message.set({ 
                    text: error.error?.message || "Kupón sa nepodarilo overiť.", 
                    tone: "error" 
                })
            }
        })
    }

    // Method For Remove The Coupon
    removeCoupon():void {
        this.coupon.set(null) // Removes The Coupon
        this.coupon_input.set("") // Sets The Coupon Input
        this.coupon_message.set(null) // Removes The Coupon Message
    }

    // Method For Update The Field
    updateField(field:keyof Customer, value:string):void {
        this.customer.update((customer:Customer) => ({ ...customer, [field]: field === "message" ? (value || null) : value }))
    }

    // Touch Event
    touch(field:CustomerField):void {
        this.touched.update((touched:Set<CustomerField>) => new Set(touched).add(field))
    }

    // Field Error
    fieldError(field:CustomerField):string|null {
        if(!this.submitted() && !this.touched().has(field)) return null
        return this.errors()[field] ?? null
    }

    // Method For Submit
    submit():void {
        if(this.submitting()) return

        this.submitted.set(true) // Sets The Information That It Is Submitted
        this.server_error.set(null) // Removes The Server Error

        // Moves The Focus To The First Invalid Field
        if(!this.is_form_valid()) {
            const first:string = Object.keys(this.errors())[0] // Gets The First Invalid Field
            this.document.getElementById(`checkout-${first}`)?.focus() // Focuses The Field
            return
        }

        if(this.is_closed()) return

        this.saveCustomer() // Saves The Customer

        const payload:OrderPayload = buildOrderPayload(this.items(), this.trimmedCustomer(), this.coupon()?.code ?? null, this.totals().tip) // Gets The Payload

        // Gets The Request
        const request:Observable<OrderResponse> = this.payment_method() === "card"
            ? this.paymentService.createCheckoutSession(payload)
            : this.paymentService.createCashOrder(payload)

        this.submitting.set(true) // Sets The Information That It Is Submitting

        request.subscribe({
            next:(response:OrderResponse) => {
                if(response?.success && response.url) {
                    this.redirect(response.url) // Stripe Checkout Or The Success Page
                    return
                }

                this.submitting.set(false) // Sets The Information That It Isn't Submitting
                this.server_error.set(response?.message || "Objednávku sa nepodarilo odoslať.")
            },

            error:(error:HttpErrorResponse) => {
                this.submitting.set(false) // Sets The Information That It Isn't Submitting

                // Gets The Message
                const message:string = error.error?.message || (error.status === 0
                    ? "Nepodarilo sa spojiť so serverom. Skontrolujte pripojenie a skúste to znova."
                    : "Objednávku sa nepodarilo odoslať. Skúste to prosím znova.")

                this.server_error.set(message) // Sets The Server Error
            }
        })
    }

    // Method For Redirect
    private redirect(url:string):void {
        window.location.href = url // Redirects The Page
    }

    // Method For Get The Trimmed Customer
    private trimmedCustomer():Customer {
        const customer:Customer = this.customer() // Gets The Customer

        return {
            first_name: customer.first_name.trim(),
            last_name: customer.last_name.trim(),
            address: customer.address.trim(),
            city: customer.city.trim(),
            phone_number: customer.phone_number.trim(),
            message: customer.message?.trim() || null
        }
    }

    // Method For Save The Customer
    private saveCustomer():void {
        if(typeof window !== "undefined") localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(this.trimmedCustomer())) // Stores The Customer To The Local Storage
    }

    // Method For Load The Customer
    private loadCustomer():Customer {
        if(typeof window === "undefined") return { ...EMPTY_CUSTOMER }

        try {
            const stored_customer:any = JSON.parse(localStorage.getItem(CUSTOMER_STORAGE_KEY) || "null") // Gets The Customer From The Local Storage
            return stored_customer ? { ...EMPTY_CUSTOMER, ...stored_customer } : { ...this.customer() }
        }

        catch {
            return { ...EMPTY_CUSTOMER }
        }
    }
}
