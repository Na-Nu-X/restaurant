from operator import is_
from django.http import JsonResponse
from .models import RestaurantConfig, OpeningHour, Dish, FilterGroup, Order, OrderItem, Rating, ContactMessage, Coupon, DailySoup, DailyMeal
import stripe
import json
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
import os
import urllib.parse
from django.http import HttpResponse
from django.db.models import Avg, Count
from django.db.models.functions import Round
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone
from django.db import transaction
from .ordering import OrderValidationError, buildOrderDraft, saveOrder

stripe.api_key = settings.STRIPE_SECRET_KEY

# def sendMail(user, subject, text_content, html_content, html_content_end, html_content_middle=""):
#     # Send Mail
#     subject = f"Wesiq - {subject}"
#     text_content = f"Ahoj {user.username}" + f",\n{text_content}"
#     sender = settings.EMAIL_HOST_USER
#     receiver = [user.email_address]
#     html_content = f"""
#         <h1>{f'Ahoj {user.username}'},</h1>
#         <p>{html_content}<p>
#         <h1>{html_content_middle}</h1>
#         <p>{html_content_end}<br>
#         Vaša reštaurácia.</p>
#     """

#     mail_message = EmailMultiAlternatives(subject, text_content, sender, receiver)
#     mail_message.attach_alternative(html_content, "text/html")
#     mail_message.send()

# Function For Get The Status
@csrf_exempt
def getStatus(request):
    restaurant_config = RestaurantConfig.objects.first() # Gets The Restaurant Config
    
    if restaurant_config and restaurant_config.is_force_closed:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Stav podniku bol úspešne získaný.",
            "is_open": False,
            "status": "Mimoriadne zatvorené",
            "reason": restaurant_config.closure_reason or "Dôvod nebol uvedený."
        }, status = 200)

    now = timezone.localtime(timezone.now()) # Gets The Current Time
    current_day_index = now.isoweekday() # Gets The Current Day Index
    current_time = now.time() # Gets The Current Time

    try:
        opening_hour = OpeningHour.objects.get(day_of_week = current_day_index) # Gets The Opening Hour For The Current Day

    except OpeningHour.DoesNotExist:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Stav podniku bol úspešne získaný.",
            "is_open": False,
            "status": "Zatvorené",
            "reason": "Neboli zadané otváracie hodiny."
        }, status = 200)

    if opening_hour.is_closed_all_day:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Stav podniku bol úspešne získaný.",
            "is_open": False,
            "status": "Zatvorené",
            "reason": "Pravidelný zatvárací deň."
        })

    is_inside_opening_hours = opening_hour.open_time <= current_time <= opening_hour.close_time # Checks If The Current Time Is In Opening Hours

    if is_inside_opening_hours:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Stav podniku bol úspešne získaný.",
            "is_open": True,
            "status": "Otvorené",
            "reason": None,
            "open_till": opening_hour.close_time.strftime("%H:%M")
        })

    else:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Stav podniku bol úspešne získaný.",
            "is_open": False,
            "status": "Zatvorené",
            "reason": "Mimo otváracích hodín.",
            "next_open": opening_hour.open_time.strftime("%H:%M")
        })

# Function For Get The Opening Hours
def getOpeningHours(request):
    hours = OpeningHour.objects.order_by("day_of_week") # Gets The Opening Hours Of The Whole Week

    # Creates Valid Format Of Opening Hours For JSON Response
    opening_hours = [
        {
            "day_of_week": one_day.day_of_week,
            "open_time": one_day.open_time.strftime("%H:%M"),
            "close_time": one_day.close_time.strftime("%H:%M"),
            "is_closed_all_day": one_day.is_closed_all_day
        }

        for one_day in hours
    ]

    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": True,
        "message": "Otváracie hodiny boli nájdené.",
        "today": timezone.localtime(timezone.now()).isoweekday(),
        "opening_hours": opening_hours
    }, status = 200)

# Function For Get The Today's Menu
def getTodayMenu(request):
    day = request.GET.get("day") # Gets The Day
    
    if day:
        try:
            day_number = int(day) # Gets The Day Number

        except ValueError:
            day_number = timezone.now().isoweekday() # Gets The Today's Day Number

    else:
        day_number = timezone.now().isoweekday() # Gets The Day Number

    soup = DailySoup.objects.filter(day_of_week = day_number, is_active = True).first() # Gets The Soup
    soup_data = soup.title if soup else "Polievka nebola zadaná." # Gets The Soup Data

    meals = DailyMeal.objects.filter(day_of_week = day_number, is_active = True) # Gets The Meals
    meals_data = [] # Stores The Meals Data
    
    for one_meal in meals:
        # Appends The Meal To The Meals Data
        meals_data.append({
            "id": one_meal.id,
            "number": one_meal.number,
            "title": one_meal.title,
            "price": one_meal.price
        })

    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": True,
        "message": "Dnešné menu bolo nájdené.",
        "day_number": day_number,
        "soup": soup_data,
        "meals": meals_data
    }, status = 200)

# Function For Get The Dishes
def getDishes(request):
    # Gets The Dishes
    dishes = Dish.objects.annotate(
        average_rating = Round(Avg("ratings__rating"), 1),
        rating_amount = Count("ratings")
    ).prefetch_related(
        "allergens",
        "modifier_groups__items"
    )

    # Creates Valid Format Of Dishes For JSON Response
    dishes_data = [] # Stores The Dishes Data

    for one_dish in dishes:
        modifier_groups_data = [] # Stores The Modifier Groups Data
        
        for one_group in one_dish.modifier_groups.all():
            items_data = [] # Stores The Items Data

            for item in one_group.items.all():
                items_data.append({
                    "id": item.id,
                    "title": item.title,
                    "extra_price": item.extra_price
                })

            modifier_groups_data.append({
                "id": one_group.id,
                "title": one_group.title,
                "is_multiple_choice": one_group.is_multiple_choice,
                "is_required": one_group.is_required,
                "items": items_data
            })

        dishes_data.append({
            "id": one_dish.id,
            "title": one_dish.title,
            "description": one_dish.description,
            "category_id": one_dish.category.id if one_dish.category else None,
            "price": one_dish.price,
            "image": request.build_absolute_uri(one_dish.image.url) if one_dish.image else None,
            "allergens": list(one_dish.allergens.values("number", "name")),
            "average_rating": one_dish.average_rating or 0.0,
            "rating_amount": one_dish.rating_amount,
            "modifier_groups": modifier_groups_data
        })

    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": True,
        "message": "Položky boli nájdené.",
        "dishes": list(dishes_data)
    }, status = 200, safe = False)

# Function For Get The Categories
@csrf_exempt
def getCategories(request):
    filter_groups = FilterGroup.objects.prefetch_related("categories").all() # Gets The Filter Groups With Categories

    # Creates Valid Format Of Filter Groups For JSON Response
    filter_groups_data = [
        {
            "id": one_group.id,
            "name": one_group.name,
            
            "categories": [
                {
                    "id": one_category.id,
                    "name": one_category.name,
                    "icon": one_category.icon
                }

                for one_category in one_group.categories.all()
            ]
        }

        for one_group in filter_groups
    ]

    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": True,
        "message": "Skupiny filtrov kategórií boli nájdené.",
        "filter_groups": filter_groups_data,
    }, status = 200)

# Function For Get The Image Shown In Stripe Checkout For An Order
def _stripeImageUrl(line):
    if os.environ.get("IS_LOCAL", "True") == "True" or line.dish is None or not line.dish.image:
        safe_title = urllib.parse.quote(line.title) # Gets The Safe Title
        return f"https://dummyimage.com/600x400/c2410c/fff?text={safe_title}" # Placeholder (Stripe Cannot Load Local Images)

    domain = os.environ.get("DOMAIN_URL", "localhost:8001") # Gets The Domain
    clean_domain = domain.replace("http://", "").replace("https://", "").rstrip("/") # Gets The Clean Domain

    return f"https://{clean_domain}{line.dish.image.url}" # Returns The Image URL

# Function For Check If The Restaurant Is Open
def _checkOpen(request):
    status_response = getStatus(request) # Gets The Status Response
    status_data = json.loads(status_response.content.decode("utf-8")) # Gets The Status Data

    if not status_data.get("is_open", False):
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False,
            "message": "Objednávky nie je možné uskutočniť, keď je zatvorené."
        }, status = 400)

    return None

# Function For Create The Checkout Session
@csrf_exempt
def createCheckoutSession(request):
    if request.method != "POST":
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False,
            "message": "Platba sa dá uskutočniť len pomocou POST metódy."
        }, status = 405)

    closed_response = _checkOpen(request) # Checks The Opening Hours

    if closed_response: return closed_response

    try:
        front_end_domain = os.environ.get("FRONT_END_DOMAIN_URL", "http://localhost:4200/") # Gets The Front-End Domain URL

        data = json.loads(request.body) # Gets The Data

        # Validates The Cart And Calculates The Prices
        draft = buildOrderDraft(
            data.get("items"), 
            data.get("coupon_code"), 
            include_tip = True
        )

        with transaction.atomic():
            # Saves The New Order
            new_order = saveOrder(
                draft, 
                data.get("customer"), 
                status="PENDING", 
                cash_on_delivery = False
            )

            line_items = [] # Stores The Stripe Line Items

            for one_line in draft.lines:
                # Gets The Product Data
                product_data = {
                    "name": one_line.title,
                    "images": [_stripeImageUrl(one_line)]
                }

                if one_line.modifiers:
                    product_data["description"] = one_line.modifiers_label # Shows The Chosen Options In Stripe Checkout

                # Appends The Item To The Line Items
                line_items.append({
                    "price_data": {
                        "currency": "eur",
                        "product_data": product_data,
                        "unit_amount": one_line.unit_price
                    },

                    "quantity": one_line.quantity
                })

            # Creates The Checkout Session
            checkout_session = stripe.checkout.Session.create(
                payment_method_types = ["card"],
                line_items = line_items,
                mode = "payment",
                success_url = f"{front_end_domain}success?code={new_order.tracking_code}",
                cancel_url = f"{front_end_domain}?cancel_order_code={new_order.tracking_code}",
                
                metadata={
                    "order_id": str(new_order.id)
                }
            )

            new_order.stripe_intent_id = checkout_session.id # Saves The Stripe Intent ID
            new_order.save() # Saves The Updated Order

        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Presmerovanie na platbu.",
            "url": checkout_session.url
        }, status = 200)

    except OrderValidationError as error:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False,
            "message": str(error)
        }, status = 400)

    except Exception:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False,
            "message": "Pri spracovávaní platby došlo k chybe."
        }, status = 500)

# Function For Handle The Stripe Webhook
@csrf_exempt
def stripeWebhook(request):
    payload = request.body # Gets The Payload
    sig_header = request.META.get("HTTP_STRIPE_SIGNATURE") # Gets The Signature Header
    endpoint_secret = settings.STRIPE_WEBHOOK_SECRET # Gets The Endpoint Secret

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, endpoint_secret) # Gets The Event

    except ValueError:
        return HttpResponse(status = 400)

    except stripe.error.SignatureVerificationError:
        return HttpResponse(status = 400)

    # Checkout
    if event["type"] == "checkout.session.completed":
        checkout_session = event["data"]["object"] # Gets The Checkout Session

        metadata = checkout_session.metadata # Gets The Metadata
        order_id = metadata["order_id"] # Gets The Order ID

        try:
            order = Order.objects.get(id = order_id) # Gets The Order
            order.status = "PAID" # Updates The Order Status
            order.save() # Saves The Updated Order

        except Order.DoesNotExist:
            pass

    # Expired Checkout
    if event["type"] == "checkout.session.expired":
        checkout_session = event["data"]["object"] # Gets The Checkout Session

        metadata = checkout_session.metadata # Gets The Metadata
        order_id = metadata["order_id"] # Gets The Order ID
        
        if order_id:
            order = Order.objects.get(id = order_id) # Gets The Order

            if order and order.status == "PENDING":
                order.status = "CANCELLED" # Updates The Order Status
                order.save() # Saves The Updated Order

    return HttpResponse(status = 200)

# Function For Create The Order
@csrf_exempt
def createOrder(request):
    if request.method != "POST":
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False, 
            "message": "Objednávka sa dá uskutočniť len pomocou POST metódy."
        }, status = 405)

    closed_response = _checkOpen(request) # Checks The Opening Hours

    if closed_response: return closed_response

    try:
        front_end_domain = os.environ.get("FRONT_END_DOMAIN_URL", "http://localhost:4200/") # Gets The Front-End Domain URL

        data = json.loads(request.body) # Gets The Data

        # Validates The Cart And Calculates The Prices (No Tip For Cash)
        draft = buildOrderDraft(
            data.get("items"), 
            data.get("coupon_code"), 
            include_tip = False
        )

        # Saves The New Order
        new_order = saveOrder(
            draft, 
            data.get("customer"), 
            status = "PREPARING", 
            cash_on_delivery = True
        )

        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True,
            "message": "Objednávka bola prijatá.",
            "tracking_code": new_order.tracking_code,
            "url": f"{front_end_domain}success-order?code={new_order.tracking_code}"
        }, status = 200)

    except OrderValidationError as error:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False,
            "message": str(error)
        }, status = 400)

    except Exception:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False, 
            "message": "Pri spracovávaní objednávky došlo k chybe."
        }, status = 500)

# Function For Cancel The Order
@csrf_exempt
def cancelOrder(request, tracking_code):
    try:
        order = Order.objects.get(tracking_code = tracking_code.upper(), status="PENDING") # Gets The Order
        order.status = "CANCELLED" # Updates The Order Status
        order.save() # Saves The Updated Order

        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True, 
            "message": "Objednávka bola zrušená."
        }, status = 200)

    except Order.DoesNotExist:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False, 
            "message": "Objednávku sa nepodarilo nájsť."
        }, status = 404)

# Function For Get The Order Status
@csrf_exempt
def getOrderStatus(request, tracking_code):
    try:
        order = Order.objects.prefetch_related("items__dish", "items__modifiers", "ratings").get(tracking_code = tracking_code.upper()) # Gets The Order
        ratings = {rating.dish_id: rating.rating for rating in order.ratings.all()} # Gets The Ratings Already Given For This Order

        # Gets The Ordered Dishes With The Chosen Options (The Tip Is Returned Separately)
        items = [
            {
                "line_id": one_item.id,
                "dish_id": one_item.dish_id,
                "title": one_item.dish.title if one_item.dish else "Jedlo už nie je v ponuke",
                "image": request.build_absolute_uri(one_item.dish.image.url) if one_item.dish and one_item.dish.image else None,
                "quantity": one_item.quantity,
                "unit_price": one_item.price_at_purchase,
                "modifiers": [modifier.title for modifier in one_item.modifiers.all()],
                "rating": ratings.get(one_item.dish_id)
            }

            for one_item in order.items.all()
            if not one_item.is_tip
        ]

        tip = sum(one_item.price_at_purchase * one_item.quantity for one_item in order.items.all() if one_item.is_tip) # Gets The Tip

        # Creates Valid Format Of Order Details For JSON Response
        order_details = {
            "id": order.id,
            "tracking_code": order.tracking_code,
            "first_name": order.first_name,
            "last_name": order.last_name,
            "address": order.address,
            "city": order.city,
            "phone_number": order.phone_number,
            "message": order.message,
            "price": order.price,
            "tip": tip,
            "total_price": order.total_price,
            "status": order.status,
            "cash_on_delivery": order.cash_on_delivery,
            "creation_time": order.creation_time.isoformat(),
            "items": items
        }
        
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": True, 
            "message": "Objednávka bola nájdená.",
            "order_details": order_details
        }, status = 200)
        
    except Order.DoesNotExist:
        # Sends The Data As A JSON Response
        return JsonResponse({
            "success": False, 
            "message": "Objednávku sa nepodarilo nájsť."
        }, status = 404)

# Function For Send The Rating
@csrf_exempt
def sendRating(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body) # Gets The Data
            tracking_code = data.get("tracking_code") # Gets The Tracking Code
            all_ratings = data.get("all_ratings", []) # Gets All Ratings

            order = Order.objects.get(tracking_code = tracking_code.upper(), status="COMPLETED") # Gets The Order

            for one_item in all_ratings:
                dish_id = one_item.get("dish_id") # Gets The Dish ID
                rating = one_item.get("rating") # Gets The Rating

                # Creates Or Updates The Rating
                Rating.objects.update_or_create(
                    order = order,
                    dish_id = dish_id,
                    defaults = {"rating": rating}
                )

            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": True, 
                "message": "Hodnotenia boli úspešne odoslané."
            }, status = 200)

        except Order.DoesNotExist:
            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": False, 
                "message": "Objednávka neexistuje alebo ešte nebola doručená."
            }, status = 404)

        except Exception:
            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": False, 
                "message": "Pri pridávaní hodnotenia došlo k chybe."
            }, status = 500)
            
    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": False, 
        "message": "Hodnotenie sa dá pridať len pomocou POST metódy."
    }, status = 405)

# Function For Send The Message
@csrf_exempt
def sendMessage(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body) # Gets The Data

            first_name = data.get("first_name") # Gets The First Name
            last_name = data.get("last_name") # Gets The Last Name
            email_address = data.get("email_address") # Gets The E-mail Address
            message = data.get("message") # Gets The Message
            
            # Saves The New Message
            ContactMessage.objects.create(
                first_name = first_name,
                last_name = last_name,
                email_address = email_address,
                message = message
            )

            subject = f"Reštaurácia - správa od zákazníka" # Sets The Subject
            text_content = f"{first_name} {last_name} - {email_address}\n\n{message}" # Sets The Text Content
            sender = email_address # Sets The Sender
            receiver = [settings.EMAIL_HOST_USER] # Sets The Receiver

            # Sets The HTML Content
            html_content = f"""
                <p>
                    <b>{first_name} {last_name} - {email_address}</b><br><br>
                    {message}
                </p>
            """

            mail_message = EmailMultiAlternatives(
                subject, 
                text_content, 
                sender, 
                receiver
            )

            mail_message.attach_alternative(html_content, "text/html")

            mail_message.send() # Sends The Mail
            
            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": True, 
                "message": "Správa bola odoslaná."
            }, status = 200)

        except Exception:
            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": False, 
                "message": "Pri odosielaní správy došlo k chybe."
            }, status = 500)
            
    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": False, 
        "message": "Správa sa dá odoslať len pomocou POST metódy."
    }, status = 405)

# Function For Validate The Coupon
@csrf_exempt
def validateCoupon(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body) # Gets The Data
            code = data.get("code", "").strip().upper() # Gets The Code

            coupon = Coupon.objects.get(code__iexact = code, is_active = True) # Gets The Active Coupon

            if coupon.valid_until and coupon.valid_until < timezone.now():
                # Sends The Data As A JSON Response
                return JsonResponse({
                    "success": False,
                    "message": "Platnosť zadaného kupónu už vypršala."
                }, status = 400)

            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": True,
                "message": "Kupón bol úspešne uplatnený!",
                "code": coupon.code,
                "discount_percent": coupon.discount_percent
            }, status = 200)

        except Coupon.DoesNotExist:
            # Sends The Data As A JSON Response
            return JsonResponse({
                "success": False,
                "message": "Kupón nie je platný."
            }, status = 404)

    # Sends The Data As A JSON Response
    return JsonResponse({
        "success": False, 
        "message": "Kupón sa dá uplatniť len pomocou POST metódy."
    }, status = 405)
