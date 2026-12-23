"use strict";

if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
window.addEventListener("pageshow", () => window.scrollTo(0, 0));

const menuToggle = document.querySelector(".menu-toggle");
const menuPanel = document.querySelector(".menu-panel");

function setMenuOpen(isOpen) {
	if (!menuToggle || !menuPanel) return;
	menuToggle.setAttribute("aria-expanded", String(isOpen));
	menuPanel.classList.toggle("is-open", isOpen);
}

if (menuToggle && menuPanel) {
	menuToggle.addEventListener("click", () => {
		setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
	});

	menuPanel.addEventListener("click", (event) => {
		const paymentLink = event.target.closest("a[data-payment]");
		if (paymentLink) {
			event.preventDefault();
			setMenuOpen(false);
			openPaymentForm(paymentLink.dataset.payment);
		} else if (event.target.closest("a")) {
			setMenuOpen(false);
		}
	});

	document.addEventListener("click", (event) => {
		if (!event.target.closest(".menu-wrap")) setMenuOpen(false);
	});

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
			setMenuOpen(false);
			menuToggle.focus();
		}
	});
}

const paymentDialog = document.querySelector(".payment-dialog");
const paymentMessage = document.querySelector("#payment-message");
const paymentForm = document.querySelector("#payment-form");
const titheOnlyFields = document.querySelector("#tithe-only-fields");
const paymentName = document.querySelector("#payment-name");
const paymentJumuiya = document.querySelector("#payment-jumuiya");
const paymentAmount = document.querySelector("#payment-amount");
const paymentPhone = document.querySelector("#payment-phone");
let selectedPayment = "";

function openPaymentForm(paymentType) {
	if (!paymentDialog || !paymentForm || !paymentMessage) return;
	selectedPayment = paymentType;
	const isTithe = selectedPayment === "Tithe";
	titheOnlyFields.hidden = !isTithe;
	paymentName.required = isTithe;
	paymentJumuiya.required = isTithe;
	paymentMessage.textContent = `Enter the required details to continue with ${selectedPayment}. They will not be sent until payment processing is connected.`;
	paymentForm.reset();
	paymentForm.hidden = false;
	paymentDialog.showModal();
	(isTithe ? paymentName : paymentAmount).focus();
}

if (paymentDialog && paymentForm && paymentMessage) {
	document.querySelectorAll(".giving-button[data-payment]").forEach((button) => {
		button.addEventListener("click", () => openPaymentForm(button.dataset.payment));
	});

	paymentForm.addEventListener("submit", (event) => {
		event.preventDefault();
		if (!paymentForm.reportValidity()) return;

		const accountNumber = selectedPayment === "Sadaka" ? "HS SADAKA" : "HS TITHE";
		const amount = Number(paymentAmount.value).toLocaleString("en-KE");
		const titheDetails = selectedPayment === "Tithe"
			? `Name: ${paymentName.value.trim()}\nJumuiya: ${paymentJumuiya.value.trim()}\n`
			: "";
		paymentMessage.textContent = `${selectedPayment} via M-Pesa\n${titheDetails}Amount: KSh ${amount}\nPhone number: ${paymentPhone.value}\nPaybill: 765290\nAccount number: ${accountNumber}\nYour details have not been sent. The M-Pesa prompt will be available once payment processing is connected.`;
		paymentForm.hidden = true;
	});

	paymentDialog.addEventListener("close", () => {
		paymentForm.reset();
		paymentForm.hidden = false;
	});

	document.querySelector(".dialog-close")?.addEventListener("click", () => {
		paymentDialog.close();
	});
}

const welcomeScreen = document.querySelector("#welcome-screen");
if (welcomeScreen) {
	const siteContent = document.querySelectorAll("body > header, body > main, body > .giving-section, body > footer, body > dialog");
	siteContent.forEach((element) => { element.inert = true; });

	function dismissWelcome() {
		if (welcomeScreen.classList.contains("is-leaving")) return;
		window.clearTimeout(welcomeTimer);
		welcomeScreen.classList.add("is-leaving");
		siteContent.forEach((element) => { element.inert = false; });
		window.setTimeout(() => welcomeScreen.remove(), 400);
		document.querySelector(".identity")?.focus({ preventScroll: true });
	}

	const welcomeTimer = window.setTimeout(dismissWelcome, 2000);
	welcomeScreen.focus();
}

const archivePaymentForm = document.querySelector("#archive-payment-form");
if (archivePaymentForm) {
	const requestedQuantity = Number(new URLSearchParams(window.location.search).get("quantity"));
	const quantity = Number.isSafeInteger(requestedQuantity) && requestedQuantity > 0 ? requestedQuantity : 1;
	const total = quantity * 20;
	document.querySelector("#archive-quantity").textContent = `Quantity selected: ${quantity} ${quantity === 1 ? "copy" : "copies"}.`;
	document.querySelector("#copy-total").textContent = `KSh ${total.toLocaleString("en-KE")}`;

	const phoneInput = archivePaymentForm.querySelector('input[name="phone"]');
	const requestButton = archivePaymentForm.querySelector("[data-archive-payment-request]");
	requestButton?.addEventListener("click", () => {
		if (!phoneInput.reportValidity()) return;
		const status = document.querySelector("#archive-payment-status");
		status.textContent = document.body.classList.contains("archive-page") && document.querySelector("#pamphlet-copies-list")
			? "M-Pesa prompting and payment verification are not connected yet. No payment was sent; pamphlet copies remain locked."
			: "M-Pesa prompting and payment verification are not connected yet. No payment was sent; Mass song copies remain locked.";
		status.hidden = false;
	});
}