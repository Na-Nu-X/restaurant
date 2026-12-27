import { Component, computed, inject, signal } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { FormsModule } from "@angular/forms"
import { Message } from "../services/message"
import { Toast } from "../shared/toast/toast.service"

import type { Signal, WritableSignal } from "@angular/core"

export interface ContactMessage {
    first_name:string,
    last_name:string,
    email_address:string,
    message:string
}

type ContactField = keyof ContactMessage

const EMAIL_PATTERN:RegExp = /^[^\s@]+@[^\s@]+\.[^\s@]+$/ // Defines The E-mail Pattern

// Validates The Contact Form
export function validateContact(form:ContactMessage):Partial<Record<ContactField, string>> {
    const errors:Partial<Record<ContactField, string>> = {} // Stores The Errors

    if(!form.first_name.trim()) errors.first_name = "Zadajte meno." // Sets The Error
    if(!form.last_name.trim()) errors.last_name = "Zadajte priezvisko." // Sets The Error

    if(!form.email_address.trim()) errors.email_address = "Zadajte e-mail." // Sets The Error
    else if(!EMAIL_PATTERN.test(form.email_address.trim())) errors.email_address = "Zadajte platný e-mail." // Sets The Error

    if(!form.message.trim()) errors.message = "Napíšte nám správu." // Sets The Error

    return errors // Returns The Errors
}

// Defines The Empty Form
const EMPTY_FORM:ContactMessage = { 
    first_name: "", 
    last_name: "", 
    email_address: "", 
    message: "" 
}

@Component({
    selector: "app-contact-form",
    imports: [FormsModule],
    templateUrl: "./contact-form.html",
    styleUrl: "./contact-form.scss"
})
export class ContactForm {
    private messageService:Message = inject(Message) // Gets The Message Service
    private toast:Toast = inject(Toast) // Gets The Toast

    contact_form:ContactMessage = { ...EMPTY_FORM } // Stores The Contact Form Data

    readonly submitted:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If The Contact Form Is Submitted
    readonly sending:WritableSignal<boolean> = signal<boolean>(false) // Stores The Information If The Contact Form Is Sending
    readonly errors:WritableSignal<Partial<Record<keyof ContactMessage, string>>> = signal<Partial<Record<ContactField, string>>>({}) // Stores The Information If There Are Any Errors

    // Stores The Status
    readonly status:WritableSignal<{
        tone:"success"|"error",
        text:string
    }|null> = signal<{ tone:"success"|"error", text:string }|null>(null)

    readonly has_errors:Signal<boolean> = computed<boolean>(() => Object.keys(this.errors()).length > 0) // Stores The Information If The Contact Form Has Errors

    // On Input Event
    onInput():void {
        if(this.submitted()) this.errors.set(validateContact(this.contact_form)) // Sets The Errors
    }

    // Method For Send The Message
    sendMessage():void {
        if(this.sending()) return

        this.submitted.set(true) // Sets The Information If The Contact Form Is Submitted
        this.status.set(null) // Sets The Status
        this.errors.set(validateContact(this.contact_form)) // Sets The Information If There Are Any Errors

        if(this.has_errors()) return

        this.sending.set(true) // Sets The Information If The Contact Form Is Sending

        this.messageService.sendMessage(this.contact_form).subscribe({
            next:(response:{
                success:string,
                message:string
            }) => {
                this.sending.set(false) // Sets The Information If The Contact Form Isn't Sending

                if(response?.success) {
                    this.contact_form = { ...EMPTY_FORM } // Clears The Contact Form
                    this.submitted.set(false) // Sets The Information If The Contact Form Isn't Submitted

                    // Sets The Status
                    this.status.set({ 
                        tone: "success",
                        text: "Ďakujeme, správu sme dostali. Ozveme sa vám čo najskôr." 
                    })

                    this.toast.success("Správa bola odoslaná.") // Sets The Toast
                }

                else {
                    // Sets The Status
                    this.status.set({ 
                        tone: "error", 
                        text: response?.message || "Správu sa nepodarilo odoslať." 
                    })
                }
            },

            error:(error:HttpErrorResponse) => {
                this.sending.set(false) // Sets The Information If The Contact Form Isn't Sending

                // Sets The Status
                this.status.set({ 
                    tone: "error", 
                    text: error.error?.message || "Pri odosielaní správy došlo k chybe. Skúste to prosím znova." 
                })
            }
        })
    }
}
