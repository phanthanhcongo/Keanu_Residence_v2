const SERVER_ERROR_MESSAGE = "Server error. Please try again later";

export function toUserErrorMessage(error: unknown, fallback: string = SERVER_ERROR_MESSAGE): string {
    if (error instanceof Error) {
        const message = error.message?.trim();
        if (!message) return fallback;
        if (/failed to fetch/i.test(message)) return SERVER_ERROR_MESSAGE;
        return message;
    }

    if (typeof error === "string") {
        const message = error.trim();
        if (!message) return fallback;
        if (/failed to fetch/i.test(message)) return SERVER_ERROR_MESSAGE;
        return message;
    }

    return fallback;
}

export function formatFieldError(field: string, rawMessage: string): string {
    const msg = rawMessage.toLowerCase();
    
    if (field === "email") {
        if (msg.includes("must be an email") || msg.includes("invalid") || msg.includes("valid email")) {
            return "Please enter a valid email address";
        }
        if (msg.includes("empty") || msg.includes("required")) {
            return "Email address is required";
        }
    }
    
    if (field === "password") {
        if (msg.includes("length") || msg.includes("characters") || msg.includes("longer")) {
            return "Password must be at least 6 characters";
        }
        if (msg.includes("empty") || msg.includes("required")) {
            return "Password is required";
        }
    }
    
    if (field === "confirmPassword") {
        if (msg.includes("match") || msg.includes("confirm")) {
            return "Passwords do not match";
        }
        if (msg.includes("empty") || msg.includes("required")) {
            return "Please confirm your password";
        }
    }
    
    if (field === "firstName") {
        if (msg.includes("empty") || msg.includes("required") || msg.includes("string")) {
            return "First name is required";
        }
    }
    
    if (field === "lastName") {
        if (msg.includes("empty") || msg.includes("required") || msg.includes("string")) {
            return "Last name is required";
        }
    }
    
    if (field === "phoneNumber") {
        if (msg.includes("invalid") || msg.includes("valid") || msg.includes("phone")) {
            return "Please enter a valid phone number";
        }
        if (msg.includes("empty") || msg.includes("required")) {
            return "Phone number is required";
        }
    }
    
    if (field === "agreedToPolicy") {
        if (msg.includes("agree") || msg.includes("policy")) {
            return "You must agree to the Terms and Privacy Policy";
        }
    }

    // Clean up class-validator's default formatting (remove camelCase field name prefix)
    let cleaned = rawMessage;
    const fieldPrefix = field.replace(/([A-Z])/g, " $1"); // camelCase to space
    const regex = new RegExp(`^${field}\\s+`, "i");
    if (regex.test(cleaned)) {
        cleaned = cleaned.replace(regex, "");
    }
    
    // Capitalize first letter
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}


