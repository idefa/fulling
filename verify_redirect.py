from playwright.sync_api import sync_playwright
import time

def verify_redirect():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            print("Navigating to http://localhost:3000")
            page.goto("http://localhost:3000", timeout=60000)

            # Wait for redirect
            page.wait_for_url("**/projects", timeout=10000)
            print("Redirected to projects page")

            # Take screenshot
            page.screenshot(path="/tmp/verification_redirect.png")
            print("Screenshot taken")

        except Exception as e:
            print(f"Error: {e}")
            page.screenshot(path="/tmp/verification_error.png")
        finally:
            browser.close()

if __name__ == "__main__":
    # Give server time to warm up
    time.sleep(10)
    verify_redirect()
