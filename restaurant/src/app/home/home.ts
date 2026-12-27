import { Component, afterNextRender, inject } from "@angular/core"
import { Banner } from "../banner/banner"
import { DailyMenu } from "../daily-menu/daily-menu"
import { Catalog } from "../catalog/catalog"
import { ContactSection } from "../contact-section/contact-section"
import { ActivatedRoute, Router } from "@angular/router"
import { Order } from "../services/order"
import { SECTIONS, SectionScroll } from "../shared/section-scroll"
import { Toast } from "../shared/toast/toast.service"
import { Cart } from "../services/cart"

@Component({
    selector: "app-home",

    imports: [
        Banner,
        DailyMenu,
        Catalog,
        ContactSection
    ],

    templateUrl: "./home.html",
    styleUrl: "./home.scss"
})
export class Home { 
    // Gets The Sections
    readonly sections:{
        readonly menu:"menu",
        readonly dailyMenu:"denne-menu",
        readonly contact:"kontakt"
    } = SECTIONS

    private toast:Toast = inject(Toast) // Gets The Toast
    private router:Router = inject(Router) // Gets The Router
    private cartService:Cart = inject(Cart) // Gets The Cart Service

    cancel_order_code:string|null = null // Stores The Cancel Order Code

    constructor(private route:ActivatedRoute, private orderService:Order) {
        const section_scroll:SectionScroll = inject(SectionScroll) // Gets The Section Scroll
        afterNextRender(() => section_scroll.scrollToFragment(this.route.snapshot.fragment)) // Scrolls To The Requested Section When Arriving From Another Page
    }

    // Method Which Executes In Beginning
    ngOnInit() {
        this.cancel_order_code = this.route.snapshot.queryParamMap.get("cancel_order_code") // Gets The Cancel Order Code
        
        if(this.cancel_order_code) {
            this.router.navigate([], { queryParams: { cancel_order_code: null }, queryParamsHandling: "merge", replaceUrl: true }) // Removes The Code From The URL

            // Cancels The Unpaid Order
            this.orderService.cancelOrder(this.cancel_order_code).subscribe({
                next:(response:{
                    success:string,
                    message:string
                }) => {
                    if(response && response.success) {
                        this.toast.show("Platba bola zrušená. Váš košík sme ponechali, objednávku môžete dokončiť kedykoľvek.", {
                            duration: 8000,
                            action: { label: "Otvoriť košík", run: () => this.cartService.openCart() }
                        })
                    }
                },

                error:() => {
                    //
                }
            })
        }
    }
}
