import os
from pathlib import Path
from dotenv import load_dotenv

# Environment Variables

SETTINGS_DIR = Path(__file__).resolve().parent # Gets The Settings Directory
PROJECT_ROOT = SETTINGS_DIR.parent.parent # Gets The Project Root
ENV_PATH = PROJECT_ROOT / "restaurant" / ".env" # Gets The Environment Path

load_dotenv(dotenv_path=ENV_PATH) # Loads The Environment Variables

BASE_DIR = Path(__file__).resolve().parent.parent # Gets The Base Directory

SECRET_KEY = os.environ.get("SECRET_KEY") # Gets The Secret Key

DEBUG = os.environ.get("DEBUG", "False") == "True" # Checks If The App Is In The Debug Mode

SECURE_SSL_REDIRECT = os.environ.get("SECURE_SSL_REDIRECT", "False").lower() in ("true", "1", "t")

ALLOWED_HOSTS = os.environ.get("ALLOWED_HOSTS", "").split(",") # Gets The Allowed Hosts


# Application definition

INSTALLED_APPS = [
    # Unfold Admin Page
    "unfold",
    "unfold.contrib.filters",
    "unfold.contrib.forms",

    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    "rest_framework",
    "corsheaders",
    "app"
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware"
]

ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,

        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages"
            ]
        }
    }
]

WSGI_APPLICATION = "core.wsgi.application"

# Database

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("POSTGRES_DB"),
        "USER": os.environ.get("POSTGRES_USER"),
        "PASSWORD": os.environ.get("POSTGRES_PASSWORD"),
        "HOST": "localhost",
        "PORT": "5433",
    }
}


# Password validation

AUTH_PASSWORD_VALIDATORS = [
    { "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator" },
    { "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator" },
    { "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator" },
    { "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator" }
]


# Internationalization

LANGUAGE_CODE = "sk" # Gets The Language Code
TIME_ZONE = "Europe/Bratislava" # Gets The Time Zone
USE_I18N = True
USE_TZ = True


# Static Files (CSS, JavaScript, Images)

STATIC_URL = "static/" # Gets The Static URL

CORS_ALLOWED_ORIGINS = [
    os.environ.get("FRONT_END_DOMAIN_URL", "http://localhost:4200/").rstrip("/")
]

# Stripe

STRIPE_PUBLISHABLE_KEY = os.environ.get("STRIPE_PUBLISHABLE_KEY") # Gets The Stripe Publishable Key
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY") # Gets The Stripe Secret Key
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET") # Gets The Stripe Webhook Secret

# Gmail

EMAIL_HOST = os.environ.get("EMAIL_HOST") # Gets The E-mail Host
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER") # Gets The E-mail Host User
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD") # Gets The E-mail Host Password
EMAIL_PORT = os.environ.get("EMAIL_PORT") # Gets The E-mail Port
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS") # Gets The E-mail Use TLS
EMAIL_BACKEND = os.environ.get("EMAIL_BACKEND") # Gets The E-mail Back-End

# Unfold Admin Page

# Defines The Unfold Settings
UNFOLD = {
    "SITE_TITLE": "Reštaurácia Admin",
    "SITE_HEADER": "Správa reštaurácie",
    "SITE_URL": "/",
    
    "COLORS": {
        "primary": {
            "50": "255 247 237",
            "100": "255 237 213",
            "200": "254 215 170",
            "300": "253 186 116",
            "400": "251 146 60",
            "500": "234 88 12",
            "600": "194 65 12",
            "700": "154 52 18",
            "800": "124 45 18",
            "900": "92 33 14",
            "950": "67 20 7"
        }
    }
}

# Media

MEDIA_URL = "/media/" # Gets The Media URL
MEDIA_ROOT = BASE_DIR / "media" # Gets The Media Root

# Other Production Settings

SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE")
CSRF_COOKIE_SECURE = os.environ.get("CSRF_COOKIE_SECURE")
SECURE_HSTS_SECONDS = os.environ.get("SECURE_HSTS_SECONDS")
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.environ.get("SECURE_HSTS_INCLUDE_SUBDOMAINS")
SECURE_HSTS_PRELOAD = os.environ.get("SECURE_HSTS_PRELOAD")
