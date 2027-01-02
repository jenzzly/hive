import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Currency, Language } from '../types';

/**
 * i18n (1 Jan 2027): English / Français / Kinyarwanda.
 * - Every key exists in all three locales (Record<Language,
 *   Record<TranslationKey, string>> makes a missing translation a
 *   compile error); t() still falls back to English, never to the
 *   raw key, so no key can leak into the UI.
 * - Choice persists in localStorage (hive_lang) and, when signed
 *   in, on the user profile (LanguageSelect + Settings write it;
 *   App syncs profile -> UI on login).
 * - <html lang> follows the choice; dates/numbers/currency use
 *   Intl with the matching locale (rw-RW / fr-RW / en-RW).
 */

export type TranslationKey =
  | "browse"
  | "dashboard"
  | "myProperty"
  | "contracts"
  | "maintenance"
  | "signIn"
  | "getStarted"
  | "signOut"
  | "settings"
  | "systemAdmin"
  | "available"
  | "occupied"
  | "perMonth"
  | "bookProperty"
  | "loginToBook"
  | "contactOwner"
  | "sendMessage"
  | "messageSent"
  | "amenities"
  | "about"
  | "location"
  | "back"
  | "loading"
  | "noProperties"
  | "searchLocation"
  | "search"
  | "filters"
  | "clearFilters"
  | "availableProperties"
  | "propertiesFound"
  | "propertyFound"
  | "bookingRequest"
  | "bookingMessage"
  | "submitBooking"
  | "bookingSuccess"
  | "category"
  | "type"
  | "subcategory"
  | "minPrice"
  | "maxPrice"
  | "anyCategory"
  | "anyType"
  | "anySubcategory"
  | "applyFilters"
  | "reset"
  | "done"
  | "longTermRentals"
  | "heroTitle"
  | "heroSub"
  | "name"
  | "email"
  | "password"
  | "language"
  | "saveChanges"
  | "userSettings"
  | "changePassword"
  | "newPassword"
  | "confirmPassword"
  | "profileUpdated"
  | "passwordUpdated"
  | "english"
  | "french"
  | "kinyarwanda"
  | "forgotPassword"
  | "sendResetLink"
  | "resetEmailSent"
  | "backToLogin"
  | "resetPassword"
  | "prev"
  | "next"
  | "messages"
  | "propertyLocation"
  | "openInMap"
  | "profileInformation"
  | "home"
  | "browseHomes"
  | "howItWorks"
  | "forOwners"
  | "openApp"
  | "profile"
  | "primaryNav"
  | "terraviserHome"
  | "accountMenuFor"
  | "unreadCount"
  | "openMenu"
  | "closeMenu"
  | "more"
  | "moreNavigation"
  | "breadcrumb"
  | "navigationFor"
  | "roleHome"
  | "user"
  | "overview"
  | "properties"
  | "money"
  | "leases"
  | "analytics"
  | "myHome"
  | "payRent"
  | "repair"
  | "lease"
  | "moderation"
  | "paymentReviews"
  | "users"
  | "compliance"
  | "health"
  | "reports"
  | "renter"
  | "owner"
  | "addProperty"
  | "moneyRentRoll"
  | "systemAdmins"
  | "footerTagline"
  | "marketplace"
  | "aboutUs"
  | "partnership"
  | "careers"
  | "legal"
  | "privacyPolicy"
  | "termsOfService"
  | "contact"
  | "reportBug"
  | "allRightsReserved"
  | "pageNotFound"
  | "pageNotFoundSub"
  | "tryAgain"
  | "retry"
  | "somethingWentWrong"
  | "cancel"
  | "save"
  | "saving"
  | "saved"
  | "unsavedChanges"
  | "couldNotSave"
  | "failed"
  | "edit"
  | "delete"
  | "view"
  | "share"
  | "copied"
  | "copyLink"
  | "shareWhatsApp"
  | "shareFacebook"
  | "change"
  | "open"
  | "review"
  | "today"
  | "yesterday"
  | "you"
  | "any"
  | "allHomes"
  | "house"
  | "apartment"
  | "villa"
  | "studio"
  | "room"
  | "propertyType"
  | "clearLocationSearch"
  | "searchByArea"
  | "listYourProperty"
  | "manageYourProperties"
  | "goToMyHome"
  | "reviewListings"
  | "propertiesLoadError"
  | "priceRangeInvalid"
  | "loadingHomes"
  | "searchHint"
  | "loadingProperties"
  | "propertiesUnavailable"
  | "tryAdjustFilters"
  | "propertyPages"
  | "minChip"
  | "maxChip"
  | "howTitle"
  | "forRenters"
  | "stepSearchTitle"
  | "stepSearchText"
  | "stepReserveTitle"
  | "stepReserveText"
  | "stepPayTitle"
  | "stepPayText"
  | "stepListTitle"
  | "stepListText"
  | "stepManageTitle"
  | "stepManageText"
  | "stepVerifyTitle"
  | "stepVerifyText"
  | "whyTerraviser"
  | "verifiedListings"
  | "verifiedListingsText"
  | "paymentProof"
  | "paymentProofText"
  | "ebmReceipts"
  | "ebmReceiptsText"
  | "ownerCtaTitle"
  | "ownerCtaText"
  | "welcomeBack"
  | "loginSub"
  | "createAccount"
  | "account"
  | "loginCardSub"
  | "emailAddress"
  | "signingIn"
  | "newToTerraviser"
  | "invalidCredentials"
  | "tooManyAttempts"
  | "showPassword"
  | "hidePassword"
  | "registerTitle"
  | "registerSub"
  | "registerCardSub"
  | "fullNameRequired"
  | "emailRequired"
  | "passwordRequired"
  | "min6Placeholder"
  | "atLeast6"
  | "iAmA"
  | "creatingAccount"
  | "alreadyHaveAccount"
  | "enterFullName"
  | "passwordMin6"
  | "emailExists"
  | "propertyOwner"
  | "forgotSub"
  | "forgotCardSub"
  | "sending"
  | "conversations"
  | "inbox"
  | "archived"
  | "searchConversations"
  | "searchPropertyOrMessage"
  | "loadingConversations"
  | "noMatches"
  | "noConversationsYet"
  | "nothingArchived"
  | "tryDifferentProperty"
  | "ownerNoConv"
  | "renterNoConv"
  | "archivedHere"
  | "viewMyProperties"
  | "noPreviewYet"
  | "archiveConvAbout"
  | "restoreConvAbout"
  | "deleteConvAbout"
  | "conversationAbout"
  | "conversation"
  | "selectConversation"
  | "selectConversationSub"
  | "backToConversations"
  | "aboutThisProperty"
  | "archiveConversation"
  | "archive"
  | "restoreConversation"
  | "restore"
  | "messageHistory"
  | "loadingMessages"
  | "noMessagesYet"
  | "noMessagesSub"
  | "deleteThisMessage"
  | "conversationArchived"
  | "messageAbout"
  | "messagePerson"
  | "sendingMessage"
  | "conversationsLoadError"
  | "conversationLoadError"
  | "failedToSend"
  | "conversationArchivedToast"
  | "conversationRestored"
  | "deleteConversationConfirm"
  | "conversationDeleted"
  | "failedToDelete"
  | "deleteMessageConfirm"
  | "failedDeleteMessage"
  | "profileHint"
  | "notifications"
  | "notificationsHint"
  | "languageCurrency"
  | "security"
  | "securityHint"
  | "platform"
  | "ownerPagePayments"
  | "payments"
  | "platformHint"
  | "ownerPaymentsHint"
  | "payRentReceiptsHint"
  | "dangerZone"
  | "dangerHint"
  | "settingsSub"
  | "settingsSections"
  | "howYouAppear"
  | "uploading"
  | "changePhoto"
  | "changeProfilePhoto"
  | "locationPlaceholder"
  | "memberSince"
  | "accountId"
  | "notificationsSub"
  | "newMessagesHint"
  | "rentPayments"
  | "paymentUpdates"
  | "ownerPaymentHint"
  | "renterPaymentHint"
  | "repairUpdates"
  | "repairHint"
  | "maintenanceHint"
  | "bookingRequests"
  | "moderationQueue"
  | "bookingRequestsHint"
  | "moderationHint"
  | "languageSub"
  | "defaultCurrency"
  | "usDollar"
  | "rwandanFranc"
  | "currencyHelp"
  | "securitySub"
  | "currentPassword"
  | "repeatPassword"
  | "updating"
  | "signedInAs"
  | "passwordsDoNotMatch"
  | "notAuthenticated"
  | "currentPasswordIncorrect"
  | "failedUpdatePassword"
  | "notificationPrefsSaved"
  | "ownerPageSaved"
  | "renterPaymentsSub"
  | "payRentHint"
  | "currencyChangeHint"
  | "ownerPaymentsSub"
  | "platformFeeNote"
  | "publicOwnerPage"
  | "publicOwnerPageHint"
  | "pageName"
  | "pageAddress"
  | "yourNameSlug"
  | "moneyRentRollHint"
  | "platformSub"
  | "platformSettings"
  | "platformSettingsHint"
  | "paymentReviewsHint"
  | "dangerSub"
  | "signOutDeviceHint"
  | "deleteAccount"
  | "deleteAccountHint"
  | "requestDeletion"
  | "deleteAccountSubject"
  | "propertyLoadError"
  | "writeMessageToOwner"
  | "messageSendFailed"
  | "chooseMoveInDate"
  | "chooseStayLength"
  | "writeShortMessage"
  | "reservationFailed"
  | "propertyNotFound"
  | "propertyNotFoundSub"
  | "browseProperties"
  | "loginToBookSub"
  | "ownerReviewSoon"
  | "messageTheOwner"
  | "afterReservingNote"
  | "moveInDate"
  | "stayLength"
  | "monthCount"
  | "monthsCount"
  | "phoneOptional"
  | "phonePlaceholder"
  | "messageToOwner"
  | "reserveHelperBoth"
  | "reserveHelperDate"
  | "reserveHelperMessage"
  | "signInToMessageOwner"
  | "writeMessagePlaceholder"
  | "writeMessageHelper"
  | "occupiedNotBookable"
  | "backToUnits"
  | "availableUnits"
  | "getDirections"
  | "directionsHint"
  | "afterBookingNote"
  | "approxAreaOnly"
  | "exactLocationLockedTitle"
  | "exactLocationLockedBody"
  | "messageViaPlatform"
  | "exactAddress"
  | "directionsNote"
  | "welcomeName"
  | "dueThisMonth"
  | "noActiveLease"
  | "submitPaymentProof"
  | "amount"
  | "currency"
  | "date"
  | "status"
  | "actions"
  | "title"
  | "description"
  | "priority"
  | "low"
  | "medium"
  | "high"
  | "urgent"
  | "newRequest"
  | "submitRequest"
  | "noRequestsYet"
  | "pending"
  | "approved"
  | "rejected"
  | "verified"
  | "paid"
  | "overdue"
  | "balance"
  | "total"
  | "receipt"
  | "download"
  | "upload"
  | "requiredField"
  | "loadFailedRetry"
  | "getStartedFree"
  | "lookingToRent"
  | "listingHomesForRent"
  | "loginFailed"
  | "registrationFailed"
  | "resetEmailFailed"
  | "homeListed"
  | "homesListed"
  | "pageNumber"
  | "sharePropertyText"
  | "onGoogleMaps"
  | "unit"
  | "garage"
  | "commercial"
  | "residential"
  | "detachedHouse"
  | "moreCount"
  | "opListings"
  | "opAreasServed"
  | "opMemberSince"
  | "opVerified"
  | "opServices"
  | "opAreas"
  | "opFeaturedListings"
  | "opNoListings"
  | "opGridView"
  | "opListView"
  | "opCall"
  | "opEmailOwner"
  | "opSharePage"
  | "opLinkCopied"
  | "opScanQr"
  | "opReviews"
  | "opResponse"
  | "opPoweredBy"
  | "opPagePrivate"
  | "opPagePrivateHint"
  | "opPageNotFound"
  | "opPageNotFoundHint"
  | "opBackHome"
  | "opContactOwner"
  | "opCustomize"
  | "opCustomizeHint"
  | "opHeadline"
  | "opHeadlinePh"
  | "opBio"
  | "opBioPh"
  | "opTheme"
  | "opLayout"
  | "opAccent"
  | "opAccentHint"
  | "opUseThemeColor"
  | "opFont"
  | "opButtonStyle"
  | "opCoverImage"
  | "opLogoImage"
  | "opImageUrlPh"
  | "opUploadImage"
  | "opCommaHint"
  | "opServicesPh"
  | "opAreasPh"
  | "opContactPrivacy"
  | "opContactPrivacyHint"
  | "opPhone"
  | "opWhatsAppNumber"
  | "opDisplayEmail"
  | "opDisplayEmailHint"
  | "opShowPhone"
  | "opShowWhatsApp"
  | "opShowEmail"
  | "opShowStats"
  | "opShowListings"
  | "opSocialLinks"
  | "opPreview"
  | "opViewPage"
  | "opSlugTaken"
  | "opSlugRequired"
  | "opThemeViolet"
  | "opThemeEmerald"
  | "opThemeNavy"
  | "opThemeSunset"
  | "opThemeMono"
  | "opThemeSand"
  | "opLayoutClassic"
  | "opLayoutGallery"
  | "opLayoutMinimal"
  | "opLayoutBold"
  | "opFontInter"
  | "opFontSerif"
  | "opFontRounded"
  | "opBtnPill"
  | "opBtnRounded"
  | "opBtnSquare"
  | "loadingYourHome"
  | "welcomeHome"
  | "there"
  | "leaseGlance"
  | "paymentHistoryNoLease"
  | "noActiveLeaseYet"
  | "noLeaseHistoryKept"
  | "noLeaseAssign"
  | "monthlyRent"
  | "leaseEnds"
  | "latestPayment"
  | "noPaymentsYet"
  | "awaitingVerification"
  | "awaitingVerificationHint"
  | "openRepairs"
  | "openRepairsHint"
  | "submitRentPayment"
  | "requestRepair"
  | "viewMyLease"
  | "noLeaseHelper"
  | "noLeaseHelperHistory"
  | "latestEbmReceipt"
  | "homeSummaryLoadError"
  | "loadingPortfolio"
  | "helloName"
  | "portfolioGlance"
  | "noPropertiesYet"
  | "addFirstProperty"
  | "addAProperty"
  | "occupiedCount"
  | "activeContracts"
  | "verifiedRentCollected"
  | "plusAmount"
  | "allTimeVerified"
  | "paymentsToVerify"
  | "awaitingApproval"
  | "manageProperties"
  | "verifyPayments"
  | "portfolioLoadError"
  | "noData"
  | "loadingPlatformOverview"
  | "systemAdminAccounts"
  | "verifiedRentRwf"
  | "reportsPdfExport"
  | "allProperties"
  | "allUsers"
  | "platformLoadError"
  | "maintenanceRequestTitle"
  | "titleRequired"
  | "descriptionRequired"
  | "maintTitlePlaceholder"
  | "maintDescPlaceholder"
  | "maintTitleError"
  | "maintDescError"
  | "completeHighlighted"
  | "submissionFailed"
  | "photosOptional"
  | "maintenancePhoto"
  | "removePhoto"
  | "photosSelected"
  | "takePhotoOrGallery"
  | "updatingDots"
  | "submittingDots"
  | "updateRequest"
  | "loadingPayments"
  | "noActiveContract"
  | "nothingSubmittedYet"
  | "balanceThisMonth"
  | "dueBy"
  | "dueByPending"
  | "submitProofOfPayment"
  | "monthPayingFor"
  | "amountPaid"
  | "notesOptional"
  | "notesPlaceholder"
  | "proofOfPaymentRequired"
  | "proofHelp"
  | "selectedFile"
  | "submitPayment"
  | "noPaymentsYetTitle"
  | "submitFirstProof"
  | "paymentHistory"
  | "month"
  | "receipts"
  | "proofPending"
  | "reasonLabel"
  | "proof"
  | "ebmReceipt"
  | "noLeaseToPay"
  | "failedSubmitPayment"
  | "paymentsLoadError"
  | "enterAmountPaid"
  | "attachProof"
  | "paymentSubmitted"
  | "propertyPortfolio"
  | "portfolioEmpty"
  | "viewFinancials"
  | "loadingRentRoll"
  | "expectedThisMonth"
  | "proofsToVerify"
  | "proofVerificationQueue"
  | "verifyPaymentProofs"
  | "filterByStatus"
  | "noRentRollRows"
  | "recordPayment"
  | "ebmReceiptsMissing"
  | "loadingLeases"
  | "noLeasesCategory"
  | "loadingMaintenance"
  | "urgentRepairs"
  | "inProgress"
  | "resolved"
  | "noMaintenanceRequests"
  | "loadingYourLease"
  | "leaseAgreement"
  | "securityDeposit"
  | "startDate"
  | "endDate"
  | "loadingRequests"
  | "noMaintenanceYet"
  | "loadingModeration"
  | "queueClear"
  | "listingsAwaitingVerification"
  | "loadingPaymentReviews"
  | "nothingToReview"
  | "paymentsAwaitingVerification"
  | "loadingCompliance"
  | "ebmCompliance"
  | "missingEbmReceipts"
  | "fullyCompliant"
  | "verifiedMissingEbm"
  | "checkingFirestore"
  | "yourConnection"
  | "fileStorage"
  | "loadingPlatformSettings"
  | "loadingUsers"
  | "noUsersGroup"
  | "searchPropertiesPlaceholder"
  | "invSub"
  | "invAddProperty"
  | "invAddUnit"
  | "invUnits"
  | "invOccupancy"
  | "invVacant"
  | "invVacancy"
  | "invPropertiesStat"
  | "invRentPotential"
  | "invSearchPh"
  | "invAllStatuses"
  | "invAllOccupancy"
  | "invPartial"
  | "invFull"
  | "invNoUnits"
  | "invTableView"
  | "invCardsView"
  | "invPropertyCol"
  | "invRentCol"
  | "invLeaseCol"
  | "invActionsCol"
  | "invManageUnits"
  | "invEditProperty"
  | "invArchiveProperty"
  | "invRestoreProperty"
  | "invViewPublic"
  | "invFinance"
  | "invNoResults"
  | "invClearSearch"
  | "invShowing"
  | "invSelected"
  | "invBulkArchive"
  | "invExportCsv"
  | "invClearSelection"
  | "invSelectProperty"
  | "invSelectAll"
  | "invArchiveConfirm"
  | "invBulkArchiveConfirm"
  | "invArchivedToast"
  | "invRestoredToast"
  | "invArchiveFailed"
  | "invLoadError"
  | "invUnitsLoadWarn"
  | "invEmptySub"
  | "invUnitCount"
  | "invNoLease"
  | "invLeaseActive"
  | "invLeaseNotice"
  | "invRentPaid"
  | "invRentOverdue"
  | "invRentPending"
  | "invRentDue"
  | "invReserved"
  | "invDraft"
  | "invMaintenanceHold"
  | "invVacating"
  | "invEditUnit"
  | "invArchiveUnit"
  | "invUnitArchived"
  | "invAddFirstUnit"
  | "invUnitsOf"
  | "invSortNewest"
  | "invSortName"
  | "invSortRent"
  | "invSortVacancy"
  | "invPublic"
  | "invPrivate"
  | "invSortBy"
  | "invStatusFilter"
  | "invOccupancyFilter"
  | "invViewMode"
  | "pgPricing"
  | "pgHelp"
  | "pgAboutTitle"
  | "pgAboutSub"
  | "pgAboutWhat"
  | "pgAboutFind"
  | "pgAboutFindText"
  | "pgAboutManage"
  | "pgAboutManageText"
  | "pgAboutTrust"
  | "pgAboutTrustText"
  | "pgAboutCta"
  | "pgWorkTitle"
  | "pgWorkSub"
  | "pgWorkRoles"
  | "pgWorkRoleEng"
  | "pgWorkRoleEngText"
  | "pgWorkRoleOps"
  | "pgWorkRoleOpsText"
  | "pgWorkRoleSupport"
  | "pgWorkRoleSupportText"
  | "pgWorkCulture"
  | "pgWorkCulture1"
  | "pgWorkCulture2"
  | "pgWorkCulture3"
  | "pgWorkApply"
  | "pgWorkApplyText"
  | "pgPartnerTitle"
  | "pgPartnerSub"
  | "pgPartnerAgents"
  | "pgPartnerAgentsText"
  | "pgPartnerOwners"
  | "pgPartnerOwnersText"
  | "pgPartnerDevs"
  | "pgPartnerDevsText"
  | "pgPartnerBanks"
  | "pgPartnerBanksText"
  | "pgPartnerBenefits"
  | "pgPartnerBenefit1"
  | "pgPartnerBenefit2"
  | "pgPartnerBenefit3"
  | "pgPartnerProcess"
  | "pgPartnerStep1"
  | "pgPartnerStep2"
  | "pgPartnerStep3"
  | "pgPartnerForm"
  | "pgPartnerName"
  | "pgPartnerType"
  | "pgPartnerMsg"
  | "pgPartnerSend"
  | "pgPartnerMailNote"
  | "pgPricingTitle"
  | "pgPricingSub"
  | "pgPriceRenter"
  | "pgPriceRenterText"
  | "pgPriceOwner"
  | "pgPriceOwnerText"
  | "pgPricePartner"
  | "pgPricePartnerText"
  | "pgPriceFree"
  | "pgPriceAsk"
  | "pgHelpTitle"
  | "pgHelpSub"
  | "pgHelpQ1"
  | "pgHelpA1"
  | "pgHelpQ2"
  | "pgHelpA2"
  | "pgHelpQ3"
  | "pgHelpA3"
  | "pgHelpQ4"
  | "pgHelpA4"
  | "pgHelpQ5"
  | "pgHelpA5"
  | "pgContactUs"
  | "pgEmailUs"
  | "pgCallUs";

export const LOCALES: Record<Language, string> = { en: 'en-RW', fr: 'fr-RW', rw: 'rw-RW' };

export const isLanguage = (v: unknown): v is Language => v === 'en' || v === 'fr' || v === 'rw';


const translations: Record<Language, Record<TranslationKey, string>> = {
  en: {
    browse: "Browse",
    dashboard: "Dashboard",
    myProperty: "My property",
    contracts: "Contracts",
    maintenance: "Maintenance",
    signIn: "Sign in",
    getStarted: "Get started",
    signOut: "Sign out",
    settings: "Settings",
    systemAdmin: "System admin",
    available: "Available",
    occupied: "Occupied",
    perMonth: "/month",
    bookProperty: "Reserve this property",
    loginToBook: "Sign in to reserve",
    contactOwner: "Contact owner",
    sendMessage: "Send message",
    messageSent: "Message sent ✓",
    amenities: "Amenities",
    about: "About this property",
    location: "Location",
    back: "← Back",
    loading: "Loading…",
    noProperties: "No properties found",
    searchLocation: "Search by area, e.g. Kacyiru",
    search: "Search",
    filters: "Filters",
    clearFilters: "Clear filters",
    availableProperties: "Available properties",
    propertiesFound: "properties found",
    propertyFound: "property found",
    bookingRequest: "Reserve / rent this property",
    bookingMessage: "Tell the owner why you want to reserve this property…",
    submitBooking: "Submit reservation request",
    bookingSuccess: "Reservation request sent!",
    category: "Category",
    type: "Type",
    subcategory: "Subcategory",
    minPrice: "Min price",
    maxPrice: "Max price",
    anyCategory: "Any category",
    anyType: "Any type",
    anySubcategory: "Any subcategory",
    applyFilters: "Apply filters",
    reset: "Reset",
    done: "Done",
    longTermRentals: "Long-term rentals",
    heroTitle: "Find your place. Stay a while.",
    heroSub: "Browse verified long-term rental properties — apartments, houses, studios and more.",
    name: "Full name",
    email: "Email",
    password: "Password",
    language: "Language",
    saveChanges: "Save changes",
    userSettings: "Account settings",
    changePassword: "Change password",
    newPassword: "New password",
    confirmPassword: "Confirm password",
    profileUpdated: "Profile updated!",
    passwordUpdated: "Password updated!",
    english: "English",
    french: "French",
    kinyarwanda: "Kinyarwanda",
    forgotPassword: "Forgot password?",
    sendResetLink: "Send reset link",
    resetEmailSent: "Reset link sent! Check your email.",
    backToLogin: "Back to sign in",
    resetPassword: "Reset password",
    prev: "Prev",
    next: "Next",
    messages: "Messages",
    propertyLocation: "Property location",
    openInMap: "Open in full map",
    profileInformation: "Profile information",
    home: "Home",
    browseHomes: "Browse homes",
    howItWorks: "How it works",
    forOwners: "For owners",
    openApp: "Open app",
    profile: "Profile",
    primaryNav: "Primary",
    terraviserHome: "TerraViser home",
    accountMenuFor: "Account menu for {name}",
    unreadCount: "{count} unread",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    more: "More",
    moreNavigation: "More navigation",
    breadcrumb: "Breadcrumb",
    navigationFor: "{role} navigation",
    roleHome: "TerraViser {role} home",
    user: "User",
    overview: "Overview",
    properties: "Properties",
    money: "Money",
    leases: "Leases",
    analytics: "Analytics",
    myHome: "My home",
    payRent: "Pay rent",
    repair: "Repair",
    lease: "Lease",
    moderation: "Moderation",
    paymentReviews: "Payment reviews",
    users: "Users",
    compliance: "Compliance",
    health: "Health",
    reports: "Reports",
    renter: "Renter",
    owner: "Owner",
    addProperty: "Add property",
    moneyRentRoll: "Money · Rent roll",
    systemAdmins: "System admins",
    footerTagline: "Find a house, apartment or villa to rent — and manage your rentals in one place.",
    marketplace: "Marketplace",
    aboutUs: "About us",
    partnership: "Partnership",
    careers: "Careers",
    legal: "Legal",
    privacyPolicy: "Privacy policy",
    termsOfService: "Terms of service",
    contact: "Contact",
    reportBug: "Report a bug / Support",
    allRightsReserved: "© {year} TerraViser. All rights reserved.",
    pageNotFound: "Page not found",
    pageNotFoundSub: "That link does not exist or has moved.",
    tryAgain: "Try again",
    retry: "Retry",
    somethingWentWrong: "Something went wrong",
    cancel: "Cancel",
    save: "Save",
    saving: "Saving…",
    saved: "✓ Saved",
    unsavedChanges: "Unsaved changes",
    couldNotSave: "Could not save — try again",
    failed: "Failed",
    edit: "Edit",
    delete: "Delete",
    view: "View",
    share: "Share",
    copied: "Copied!",
    copyLink: "Copy link",
    shareWhatsApp: "Share on WhatsApp",
    shareFacebook: "Share on Facebook",
    change: "Change",
    open: "Open",
    review: "Review",
    today: "Today",
    yesterday: "Yesterday",
    you: "You",
    any: "Any",
    allHomes: "All homes",
    house: "House",
    apartment: "Apartment",
    villa: "Villa",
    studio: "Studio",
    room: "Room",
    propertyType: "Property type",
    clearLocationSearch: "Clear location search",
    searchByArea: "Search by area",
    listYourProperty: "List your property",
    manageYourProperties: "Manage your properties",
    goToMyHome: "Go to my home",
    reviewListings: "Review listings",
    propertiesLoadError: "Properties could not be loaded right now. Please refresh the page.",
    priceRangeInvalid: "Minimum price is higher than maximum price. Lower the minimum or raise the maximum — price filtering is paused until this is fixed.",
    loadingHomes: "Loading homes…",
    searchHint: "Search by area, or filter by price and type.",
    loadingProperties: "Loading properties…",
    propertiesUnavailable: "Properties unavailable",
    tryAdjustFilters: "Try adjusting or clearing your filters",
    propertyPages: "Property pages",
    minChip: "Min {amount}",
    maxChip: "Max {amount}",
    howTitle: "Renting, without the runaround",
    forRenters: "For renters",
    stepSearchTitle: "Search by area",
    stepSearchText: "Filter houses, apartments and villas by location, type and price.",
    stepReserveTitle: "Reserve your place",
    stepReserveText: "Open a listing, check the details and send your request to the owner.",
    stepPayTitle: "Pay and keep proof",
    stepPayText: "Upload your payment proof and keep your EBM receipt with your record.",
    stepListTitle: "List your property",
    stepListText: "Add photos, price and amenities, then publish it for renters to find.",
    stepManageTitle: "Manage requests and leases",
    stepManageText: "Review booking requests and keep leases and maintenance in one place.",
    stepVerifyTitle: "Verify rent, share receipts",
    stepVerifyText: "Check payment proof, confirm rent and attach the EBM receipt.",
    whyTerraviser: "Why TerraViser",
    verifiedListings: "Verified listings",
    verifiedListingsText: "Long-term homes listed by their owners, with clear prices per month.",
    paymentProof: "Payment proof",
    paymentProofText: "Renters upload proof of payment; owners verify it before it counts.",
    ebmReceipts: "EBM receipts",
    ebmReceiptsText: "Receipts stay attached to the payment record, ready to download.",
    ownerCtaTitle: "Own a house, apartment or villa?",
    ownerCtaText: "List it where renters are looking, then manage requests, leases, maintenance and rent from one simple dashboard.",
    welcomeBack: "Welcome back to TerraViser",
    loginSub: "Sign in to manage your home, rent payments, repairs and messages in one place.",
    createAccount: "Create account",
    account: "Account",
    loginCardSub: "Use the email and password for your TerraViser account.",
    emailAddress: "Email address",
    signingIn: "Signing in…",
    newToTerraviser: "New to TerraViser?",
    invalidCredentials: "Invalid email or password. Please try again.",
    tooManyAttempts: "Too many attempts. Please try again later.",
    showPassword: "Show password",
    hidePassword: "Hide password",
    registerTitle: "Create your TerraViser account",
    registerSub: "Find a house, apartment or villa to rent — or list and manage your own properties.",
    registerCardSub: "It takes a minute. No hidden fees.",
    fullNameRequired: "Full name *",
    emailRequired: "Email address *",
    passwordRequired: "Password *",
    min6Placeholder: "Min. 6 characters",
    atLeast6: "At least 6 characters.",
    iAmA: "I am a…",
    creatingAccount: "Creating account…",
    alreadyHaveAccount: "Already have an account?",
    enterFullName: "Please enter your full name.",
    passwordMin6: "Password must be at least 6 characters.",
    emailExists: "An account with this email already exists.",
    propertyOwner: "Property owner",
    forgotSub: "Enter the email for your TerraViser account and we will send you a reset link.",
    forgotCardSub: "We will email you a link to set a new password.",
    sending: "Sending…",
    conversations: "Conversations",
    inbox: "Inbox",
    archived: "Archived",
    searchConversations: "Search conversations",
    searchPropertyOrMessage: "Search property or message",
    loadingConversations: "Loading conversations",
    noMatches: "No matches",
    noConversationsYet: "No conversations yet",
    nothingArchived: "Nothing archived",
    tryDifferentProperty: "Try a different property name.",
    ownerNoConv: "When a renter asks about your property, the conversation appears here.",
    renterNoConv: "Find a home you like and message the owner to start.",
    archivedHere: "Archived conversations will appear here.",
    viewMyProperties: "View my properties",
    noPreviewYet: "No preview yet",
    archiveConvAbout: "Archive conversation about {title}",
    restoreConvAbout: "Restore conversation about {title}",
    deleteConvAbout: "Delete conversation about {title}",
    conversationAbout: "Conversation about {title}",
    conversation: "Conversation",
    selectConversation: "Select a conversation",
    selectConversationSub: "Choose a property on the left to read and reply.",
    backToConversations: "Back to conversations",
    aboutThisProperty: "{name} · about this property",
    archiveConversation: "Archive conversation",
    archive: "Archive",
    restoreConversation: "Restore conversation",
    restore: "Restore",
    messageHistory: "Message history",
    loadingMessages: "Loading messages…",
    noMessagesYet: "No messages yet",
    noMessagesSub: "Say hello and ask about viewing, rent, or move-in dates.",
    deleteThisMessage: "Delete this message",
    conversationArchived: "This conversation is archived.",
    messageAbout: "Message about {title}",
    messagePerson: "Message {name}…",
    sendingMessage: "Sending message",
    conversationsLoadError: "Your conversations could not be loaded. Check your connection and try again.",
    conversationLoadError: "This conversation could not be loaded.",
    failedToSend: "Failed to send",
    conversationArchivedToast: "Conversation archived.",
    conversationRestored: "Conversation restored to inbox.",
    deleteConversationConfirm: "Permanently delete this entire conversation for both parties?",
    conversationDeleted: "Conversation deleted.",
    failedToDelete: "Failed to delete.",
    deleteMessageConfirm: "Delete this message? This cannot be undone.",
    failedDeleteMessage: "Failed to delete message.",
    profileHint: "Name, photo, location",
    notifications: "Notifications",
    notificationsHint: "What we tell you about",
    languageCurrency: "Language & currency",
    security: "Security",
    securityHint: "Password and sign-in",
    platform: "Platform",
    ownerPagePayments: "Owner page & payments",
    payments: "Payments",
    platformHint: "Fees and platform defaults",
    ownerPaymentsHint: "Public page, fees, rent roll",
    payRentReceiptsHint: "Pay rent and receipts",
    dangerZone: "Danger zone",
    dangerHint: "Sign out, delete account",
    settingsSub: "Manage your profile, preferences and security — {role} account.",
    settingsSections: "Settings sections",
    howYouAppear: "How you appear on TerraViser.",
    uploading: "Uploading…",
    changePhoto: "Change photo",
    changeProfilePhoto: "Change profile photo",
    locationPlaceholder: "e.g. Kigali, Rwanda",
    memberSince: "Member since",
    accountId: "Account ID",
    notificationsSub: "Choose what TerraViser tells you about. Preferences are saved on your account.",
    newMessagesHint: "New messages about a property.",
    rentPayments: "Rent payments",
    paymentUpdates: "Payment updates",
    ownerPaymentHint: "Payment proof submitted or rent due.",
    renterPaymentHint: "Your payment proof verified or rejected.",
    repairUpdates: "Repair updates",
    repairHint: "Status changes on your repair requests.",
    maintenanceHint: "New or updated maintenance requests.",
    bookingRequests: "Booking requests",
    moderationQueue: "Moderation queue",
    bookingRequestsHint: "A renter asks to reserve your property.",
    moderationHint: "Listings or payments waiting for review.",
    languageSub: "Language applies immediately; saving keeps it on your account for every device.",
    defaultCurrency: "Default currency",
    usDollar: "US Dollar",
    rwandanFranc: "Rwandan Franc",
    currencyHelp: "Prices are shown in this currency where conversion applies.",
    securitySub: "Change your password. You will stay signed in on this device.",
    currentPassword: "Current password",
    repeatPassword: "Repeat password",
    updating: "Updating…",
    signedInAs: "Signed in as",
    passwordsDoNotMatch: "Passwords do not match.",
    notAuthenticated: "Not authenticated",
    currentPasswordIncorrect: "Current password is incorrect.",
    failedUpdatePassword: "Failed to update password.",
    notificationPrefsSaved: "Notification preferences saved.",
    ownerPageSaved: "Owner page settings saved.",
    renterPaymentsSub: "Rent, payment proof and receipts for your home.",
    payRentHint: "See what is due, submit payment proof and keep your EBM receipt.",
    currencyChangeHint: "{currency} — change it under Language & currency.",
    ownerPaymentsSub: "Your public owner page and how rent money is tracked.",
    platformFeeNote: "Your platform fee is {fee}%.",
    publicOwnerPage: "Public owner page",
    publicOwnerPageHint: "Renters can open your page and see your listed homes.",
    pageName: "Page name",
    pageAddress: "Page address",
    yourNameSlug: "your-name",
    moneyRentRollHint: "Verify payment proof, record payments, share EBM receipts.",
    platformSub: "Platform-wide fees and defaults. These apply to every renter and owner.",
    platformSettings: "Platform settings",
    platformSettingsHint: "Service fee, default currency and default language.",
    paymentReviewsHint: "Check rent payment proof waiting for review.",
    dangerSub: "Actions that end your session or your account.",
    signOutDeviceHint: "Sign out of TerraViser on this device.",
    deleteAccount: "Delete account",
    deleteAccountHint: "Account deletion is handled by the TerraViser team so leases and payment records are closed correctly. Email us from {email}.",
    requestDeletion: "Request deletion",
    deleteAccountSubject: "Delete my TerraViser account",
    propertyLoadError: "This property could not be loaded. It may be private, archived, or your connection dropped.",
    writeMessageToOwner: "Please write a message to the owner.",
    messageSendFailed: "Message could not be sent. Your text is kept — please try again.",
    chooseMoveInDate: "Please choose your preferred move-in date.",
    chooseStayLength: "Please choose how long you would like to stay.",
    writeShortMessage: "Please write a short message to the owner.",
    reservationFailed: "Reservation failed. Please try again.",
    propertyNotFound: "Property not found",
    propertyNotFoundSub: "This listing may have been removed or archived.",
    browseProperties: "Browse properties",
    loginToBookSub: "Create an account or sign in to send a reservation request for this property.",
    ownerReviewSoon: "The owner will review your request shortly.",
    messageTheOwner: "Message the owner",
    afterReservingNote: "After reserving, all of the property's details — including telephone and address — are provided in your reservation confirmation and your account.",
    moveInDate: "Preferred move-in date *",
    stayLength: "How long would you like to stay? *",
    monthCount: "{count} month",
    monthsCount: "{count} months",
    phoneOptional: "Phone (optional)",
    phonePlaceholder: "e.g. +250 7XX XXX XXX",
    messageToOwner: "Message to owner *",
    reserveHelperBoth: "To reserve, add a move-in date and a message.",
    reserveHelperDate: "To reserve, add a move-in date.",
    reserveHelperMessage: "To reserve, add a message to the owner.",
    signInToMessageOwner: "Sign in to send a message to the owner.",
    writeMessagePlaceholder: "Write a message…",
    writeMessageHelper: "Write a message above to enable sending.",
    occupiedNotBookable: "This property is currently occupied and not available for booking.",
    backToUnits: "← Back to property units",
    availableUnits: "Available units ({count})",
    getDirections: "Get directions",
    directionsHint: "Open the exact address in your preferred maps app for directions.",
    afterBookingNote: "For your safety and the owner's, contact stays on Terraviser. The exact address and directions unlock in your account once your contract is active.",
    approxAreaOnly: "Approximate area only",
    exactLocationLockedTitle: "Exact address shared after your contract is active",
    exactLocationLockedBody: "To protect owners and keep every booking covered by Terraviser, the exact address, map pin and directions are shown only to the owner and to tenants with an active contract for this home. Message or book through Terraviser and the owner will arrange your visit here.",
    messageViaPlatform: "Message via Terraviser",
    exactAddress: "Exact address",
    directionsNote: "Directions note",
    welcomeName: "Welcome, {name}",
    dueThisMonth: "Due this month",
    noActiveLease: "No active lease",
    submitPaymentProof: "Submit payment proof",
    amount: "Amount",
    currency: "Currency",
    date: "Date",
    status: "Status",
    actions: "Actions",
    title: "Title",
    description: "Description",
    priority: "Priority",
    low: "Low",
    medium: "Medium",
    high: "High",
    urgent: "Urgent",
    newRequest: "New request",
    submitRequest: "Submit request",
    noRequestsYet: "No requests yet",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
    verified: "Verified",
    paid: "Paid",
    overdue: "Overdue",
    balance: "Balance",
    total: "Total",
    receipt: "Receipt",
    download: "Download",
    upload: "Upload",
    requiredField: "This field is required.",
    loadFailedRetry: "Could not load. Check your connection and try again.",
    getStartedFree: "{action} — it's free",
    lookingToRent: "Looking to rent a home",
    listingHomesForRent: "Listing homes for rent",
    loginFailed: "Login failed. Please try again.",
    registrationFailed: "Registration failed. Please try again.",
    resetEmailFailed: "Failed to send reset email.",
    homeListed: "{count} home listed — search by area, or filter by price and type.",
    homesListed: "{count} homes listed — search by area, or filter by price and type.",
    pageNumber: "Page {count}",
    sharePropertyText: "{title} — Check out this property on TerraViser!",
    onGoogleMaps: "{location} on Google Maps",
    unit: "Unit",
    garage: "Garage",
    commercial: "Commercial",
    residential: "Residential",
    detachedHouse: "Detached House",
    moreCount: "+{count} more",
    opListings: "Listings",
    opAreasServed: "Areas served",
    opMemberSince: "Member since {year}",
    opVerified: "Verified owner",
    opServices: "Services",
    opAreas: "Areas",
    opFeaturedListings: "Listings",
    opNoListings: "No public listings at the moment.",
    opGridView: "Grid view",
    opListView: "List view",
    opCall: "Call",
    opEmailOwner: "Email",
    opSharePage: "Share this page",
    opLinkCopied: "Link copied!",
    opScanQr: "Scan to open this page",
    opReviews: "Reviews",
    opResponse: "Response",
    opPoweredBy: "Powered by TerraViser",
    opPagePrivate: "This page is private",
    opPagePrivateHint: "The owner has not published this page yet.",
    opPageNotFound: "Page not found",
    opPageNotFoundHint: "This owner page does not exist or is not published yet.",
    opBackHome: "Back to home",
    opContactOwner: "Contact",
    opCustomize: "Customize your page",
    opCustomizeHint: "Design it your way — the preview updates as you type. Nothing is public until you save with the page switched on.",
    opHeadline: "Headline",
    opHeadlinePh: "e.g. Quality homes in Kigali, managed with care",
    opBio: "About you",
    opBioPh: "Tell renters who you are and how you work…",
    opTheme: "Theme",
    opLayout: "Layout",
    opAccent: "Accent color",
    opAccentHint: "Overrides the theme color on buttons and highlights.",
    opUseThemeColor: "Use theme color",
    opFont: "Font style",
    opButtonStyle: "Button corners",
    opCoverImage: "Cover image",
    opLogoImage: "Logo / photo",
    opImageUrlPh: "Paste an image link (https://…)",
    opUploadImage: "Upload",
    opCommaHint: "Separate with commas.",
    opServicesPh: "Property management, Maintenance, Rent collection",
    opAreasPh: "Kacyiru, Kimironko, Gisozi",
    opContactPrivacy: "Contact & privacy",
    opContactPrivacyHint: "Your number and email stay private and are never shown on your public page. Renters contact you through Terraviser messages and bookings, so every deal stays covered.",
    opPhone: "Phone number",
    opWhatsAppNumber: "WhatsApp number",
    opDisplayEmail: "Public email (optional)",
    opDisplayEmailHint: "Leave empty to show your account email when switched on.",
    opShowPhone: "Show phone (call button)",
    opShowWhatsApp: "Show WhatsApp button",
    opShowEmail: "Show email button",
    opShowStats: "Show stats",
    opShowListings: "Show listings",
    opSocialLinks: "Social links",
    opPreview: "Live preview",
    opViewPage: "View page",
    opSlugTaken: "That page address is taken. Try another.",
    opSlugRequired: "Choose a page address first.",
    opThemeViolet: "Violet",
    opThemeEmerald: "Emerald",
    opThemeNavy: "Navy",
    opThemeSunset: "Sunset",
    opThemeMono: "Mono",
    opThemeSand: "Sand",
    opLayoutClassic: "Classic",
    opLayoutGallery: "Gallery",
    opLayoutMinimal: "Minimal",
    opLayoutBold: "Bold",
    opFontInter: "Inter",
    opFontSerif: "Serif display",
    opFontRounded: "Rounded",
    opBtnPill: "Pill",
    opBtnRounded: "Rounded",
    opBtnSquare: "Square",
    loadingYourHome: "Loading your home…",
    welcomeHome: "Welcome home, {name}",
    there: "there",
    leaseGlance: "Your lease, payments and repairs at a glance.",
    paymentHistoryNoLease: "We found payment history, but no active lease is linked to your account yet — ask your owner to link your lease so rent actions unlock.",
    noActiveLeaseYet: "You do not have an active lease yet.",
    noLeaseHistoryKept: "Your verified payment history below is kept. Once your owner links an active lease, submitting rent and viewing the lease will be enabled here.",
    noLeaseAssign: "When an owner assigns you a home, your lease and rent will appear here.",
    monthlyRent: "Monthly rent",
    leaseEnds: "Lease ends {date}",
    latestPayment: "Latest payment",
    noPaymentsYet: "No payments submitted yet",
    awaitingVerification: "Awaiting verification",
    awaitingVerificationHint: "Payments your owner has not verified yet",
    openRepairs: "Open repairs",
    openRepairsHint: "Maintenance requests in progress",
    submitRentPayment: "Submit rent payment",
    requestRepair: "Request a repair",
    viewMyLease: "View my lease",
    noLeaseHelper: "Submit rent and View my lease unlock once an active lease is linked.",
    noLeaseHelperHistory: "Submit rent and View my lease unlock once an active lease is linked; your existing payment history stays visible above.",
    latestEbmReceipt: "Latest EBM receipt",
    homeSummaryLoadError: "Your home summary could not be loaded.",
    loadingPortfolio: "Loading your portfolio…",
    helloName: "Hello, {name}",
    portfolioGlance: "Your properties, rent and repairs at a glance.",
    noPropertiesYet: "No properties yet",
    addFirstProperty: "Add your first property to start receiving renters.",
    addAProperty: "Add a property",
    occupiedCount: "{count} occupied",
    activeContracts: "Active contracts",
    verifiedRentCollected: "Verified rent collected",
    plusAmount: "Plus {amount}",
    allTimeVerified: "All time, verified only",
    paymentsToVerify: "Payments to verify",
    awaitingApproval: "Awaiting your approval",
    manageProperties: "Manage properties",
    verifyPayments: "Verify payments",
    portfolioLoadError: "Your portfolio summary could not be loaded.",
    noData: "No data.",
    loadingPlatformOverview: "Loading platform overview…",
    systemAdminAccounts: "{count} system admin accounts",
    verifiedRentRwf: "Verified rent (RWF)",
    reportsPdfExport: "Reports & PDF export",
    allProperties: "All properties",
    allUsers: "All users",
    platformLoadError: "Platform overview could not be loaded.",
    maintenanceRequestTitle: "Submit maintenance request",
    titleRequired: "Title *",
    descriptionRequired: "Description *",
    maintTitlePlaceholder: "e.g. Leaking kitchen tap",
    maintDescPlaceholder: "Describe the issue in detail…",
    maintTitleError: "Give the issue a short title, e.g. “Leaking kitchen tap”.",
    maintDescError: "Describe what is wrong and where it is.",
    completeHighlighted: "Please complete the highlighted fields.",
    submissionFailed: "Submission failed.",
    photosOptional: "Photos (optional)",
    maintenancePhoto: "Maintenance photo",
    removePhoto: "Remove photo",
    photosSelected: "{count} photo(s) selected — tap to change",
    takePhotoOrGallery: "Take photo or choose from gallery",
    updatingDots: "Updating…",
    submittingDots: "Submitting…",
    updateRequest: "Update request",
    loadingPayments: "Loading payments…",
    noActiveContract: "No active contract on file",
    nothingSubmittedYet: "Nothing submitted yet",
    balanceThisMonth: "Balance this month",
    dueBy: "Due by {date}",
    dueByPending: "Due by {date} · {amount} proof pending",
    submitProofOfPayment: "Submit proof of payment",
    monthPayingFor: "Month paying for *",
    amountPaid: "Amount paid *",
    notesOptional: "Notes (optional)",
    notesPlaceholder: "Transfer ref, bank, etc.",
    proofOfPaymentRequired: "Proof of payment *",
    proofHelp: "Photo or PDF of your MoMo, bank or cash receipt. On your phone you can take a photo or choose from gallery/files.",
    selectedFile: " Selected: {name}",
    submitPayment: "Submit payment",
    noPaymentsYetTitle: "No payments yet",
    submitFirstProof: "Submit your first rent payment proof above.",
    paymentHistory: "Payment history",
    month: "Month",
    receipts: "Receipts",
    proofPending: "Proof pending",
    reasonLabel: "Reason: {reason}",
    proof: "Proof",
    ebmReceipt: "EBM receipt",
    noLeaseToPay: "No active lease found, so there is no owner to pay yet.",
    failedSubmitPayment: "Failed to submit payment.",
    paymentsLoadError: "Your payments could not be loaded.",
    enterAmountPaid: "Enter the amount you paid.",
    attachProof: "Attach proof of payment (screenshot, receipt or bank slip).",
    paymentSubmitted: "Payment submitted. Your owner will verify it.",
    propertyPortfolio: "Property portfolio",
    portfolioEmpty: "Your portfolio is empty",
    viewFinancials: "View financials",
    loadingRentRoll: "Loading rent roll…",
    expectedThisMonth: "Expected this month",
    proofsToVerify: "Proofs to verify",
    proofVerificationQueue: "Proof verification queue",
    verifyPaymentProofs: "Verify payment proofs",
    filterByStatus: "Filter by status",
    noRentRollRows: "No rent roll rows",
    recordPayment: "Record payment",
    ebmReceiptsMissing: "EBM receipts missing",
    loadingLeases: "Loading leases…",
    noLeasesCategory: "No leases in this category",
    loadingMaintenance: "Loading maintenance…",
    urgentRepairs: "Urgent repairs",
    inProgress: "In progress",
    resolved: "Resolved",
    noMaintenanceRequests: "No maintenance requests",
    loadingYourLease: "Loading your lease…",
    leaseAgreement: "Lease agreement",
    securityDeposit: "Security deposit",
    startDate: "Start date",
    endDate: "End date",
    loadingRequests: "Loading requests…",
    noMaintenanceYet: "No maintenance requests yet",
    loadingModeration: "Loading moderation queue…",
    queueClear: "Queue clear",
    listingsAwaitingVerification: "Listings awaiting verification",
    loadingPaymentReviews: "Loading payment reviews…",
    nothingToReview: "Nothing to review",
    paymentsAwaitingVerification: "Payments awaiting verification",
    loadingCompliance: "Loading compliance…",
    ebmCompliance: "EBM compliance",
    missingEbmReceipts: "Missing EBM receipts",
    fullyCompliant: "Fully compliant",
    verifiedMissingEbm: "Verified payments missing an EBM receipt",
    checkingFirestore: "Checking Firestore…",
    yourConnection: "Your connection",
    fileStorage: "File storage (R2)",
    loadingPlatformSettings: "Loading platform settings…",
    loadingUsers: "Loading users…",
    noUsersGroup: "No users in this group",
    searchPropertiesPlaceholder: "Search properties by name or location…",
    invSub: "Properties, units, occupancy and rent status in one place.",
    invAddProperty: "Add property",
    invAddUnit: "Add unit",
    invUnits: "Units",
    invOccupancy: "Occupancy",
    invVacant: "Vacant",
    invVacancy: "Vacancy",
    invPropertiesStat: "Properties",
    invRentPotential: "Monthly rent potential",
    invSearchPh: "Search property, unit, area or tenant…",
    invAllStatuses: "All statuses",
    invAllOccupancy: "All occupancy",
    invPartial: "Partially occupied",
    invFull: "Fully occupied",
    invNoUnits: "No units yet",
    invTableView: "Table",
    invCardsView: "Cards",
    invPropertyCol: "Property",
    invRentCol: "Rent / month",
    invLeaseCol: "Lease & rent",
    invActionsCol: "Actions",
    invManageUnits: "Manage units",
    invEditProperty: "Edit property",
    invArchiveProperty: "Archive property",
    invRestoreProperty: "Restore property",
    invViewPublic: "View public page",
    invFinance: "Money & rent roll",
    invNoResults: "No properties match your search or filters.",
    invClearSearch: "Clear search & filters",
    invShowing: "Showing {shown} of {total}",
    invSelected: "{count} selected",
    invBulkArchive: "Archive selected",
    invExportCsv: "Export CSV",
    invClearSelection: "Clear selection",
    invSelectProperty: "Select {name}",
    invSelectAll: "Select all shown",
    invArchiveConfirm: "Archive {name} and its units, leases and payments? You can restore the property later.",
    invBulkArchiveConfirm: "Archive {count} selected properties and their related records?",
    invArchivedToast: "Property archived",
    invRestoredToast: "Property restored",
    invArchiveFailed: "Archive failed. Try again.",
    invLoadError: "Your inventory could not be loaded.",
    invUnitsLoadWarn: "Some units could not be loaded; counts may be incomplete.",
    invEmptySub: "Add your first property, then add its units to track occupancy, leases and rent.",
    invUnitCount: "{occupied} of {total} units occupied",
    invNoLease: "No active lease",
    invLeaseActive: "Lease active",
    invLeaseNotice: "Lease on notice",
    invRentPaid: "Rent paid this month",
    invRentOverdue: "Rent overdue",
    invRentPending: "Payment proof to verify",
    invRentDue: "Rent due this month",
    invReserved: "Reserved",
    invDraft: "Draft",
    invMaintenanceHold: "Maintenance hold",
    invVacating: "Vacating",
    invEditUnit: "Edit unit",
    invArchiveUnit: "Archive unit",
    invUnitArchived: "Unit archived",
    invAddFirstUnit: "Add your first unit",
    invUnitsOf: "Units in {name}",
    invSortNewest: "Newest first",
    invSortName: "Name A–Z",
    invSortRent: "Rent high–low",
    invSortVacancy: "Most vacant first",
    invPublic: "Public",
    invPrivate: "Not public",
    invSortBy: "Sort by",
    invStatusFilter: "Status filter",
    invOccupancyFilter: "Occupancy filter",
    invViewMode: "View mode",
    pgPricing: "Pricing",
    pgHelp: "Help",
    pgAboutTitle: "Renting in Rwanda, made clear and managed",
    pgAboutSub: "TerraViser helps renters find a house, apartment or villa, and helps owners manage units, leases, rent payments and repairs in one place.",
    pgAboutWhat: "What TerraViser does",
    pgAboutFind: "Find a home",
    pgAboutFindText: "Browse public listings, compare rent and location, then message or reserve with the owner.",
    pgAboutManage: "Manage rentals",
    pgAboutManageText: "Owners track properties and units, occupancy, leases, rent proof and maintenance requests from one dashboard.",
    pgAboutTrust: "Keep records",
    pgAboutTrustText: "Messages, contracts, payment proof and receipts stay attached to the rental, so both sides can check what happened.",
    pgAboutCta: "Start with a home search or list a property you own.",
    pgWorkTitle: "Work with TerraViser",
    pgWorkSub: "We are a small Rwanda-based team building rental tools for renters and owners. There are no open roles listed right now — introduce yourself and we will keep your note for the next opening.",
    pgWorkRoles: "Roles we hire for",
    pgWorkRoleEng: "Engineering",
    pgWorkRoleEngText: "Web and mobile product work: listings, owner tools, payments proof and messaging.",
    pgWorkRoleOps: "Property operations",
    pgWorkRoleOpsText: "Listing quality, owner onboarding and checking that homes match their descriptions.",
    pgWorkRoleSupport: "Customer success",
    pgWorkRoleSupportText: "Helping renters and owners in English, French and Kinyarwanda, and turning repeated problems into product fixes.",
    pgWorkCulture: "How we work",
    pgWorkCulture1: "Small team, direct feedback, decisions close to the customer.",
    pgWorkCulture2: "Ship, verify with real users, then improve — no announcement before proof.",
    pgWorkCulture3: "Rwanda first: prices, languages and payment habits that fit how people here rent.",
    pgWorkApply: "Apply by email",
    pgWorkApplyText: "Send your CV and a short note on the role you want and what you have built or managed.",
    pgPartnerTitle: "Partner with TerraViser",
    pgPartnerSub: "Bring homes, buildings or services to renters and owners who already manage their rentals here. Tell us what you offer; we agree terms in writing before anything is charged or promised.",
    pgPartnerAgents: "Agents & brokers",
    pgPartnerAgentsText: "List and manage homes for your clients, keep enquiries and reservations in one inbox.",
    pgPartnerOwners: "Owners & managers",
    pgPartnerOwnersText: "Run units, occupancy, leases, rent proof and repairs from the owner dashboard, with a public owner page.",
    pgPartnerDevs: "Developers & estates",
    pgPartnerDevsText: "Bring a building or estate online unit by unit, so vacant homes can be found and reserved.",
    pgPartnerBanks: "Banks & services",
    pgPartnerBanksText: "Mortgage, insurance, maintenance and utility services that renters and owners ask for at move-in.",
    pgPartnerBenefits: "What you get",
    pgPartnerBenefit1: "A public listing or owner page renters can find and share.",
    pgPartnerBenefit2: "One place for messages, reservations, leases and payment proof.",
    pgPartnerBenefit3: "Terms agreed in writing first — no surprise commission or listing fee.",
    pgPartnerProcess: "How it starts",
    pgPartnerStep1: "Tell us who you are and what you want to list or offer.",
    pgPartnerStep2: "We reply with the fit, the terms and any fee in writing.",
    pgPartnerStep3: "You approve, we set up your listings or page, and you start receiving enquiries.",
    pgPartnerForm: "Partner enquiry",
    pgPartnerName: "Your name",
    pgPartnerType: "Partner type",
    pgPartnerMsg: "What do you want to list or offer?",
    pgPartnerSend: "Send enquiry",
    pgPartnerMailNote: "This opens your email app addressed to our partnerships inbox.",
    pgPricingTitle: "Simple pricing, agreed before you pay",
    pgPricingSub: "Browsing and creating an account are free. If a fee ever applies to your rental, it is shown to you and agreed in writing first — never added after the fact.",
    pgPriceRenter: "Renters",
    pgPriceRenterText: "Search homes, message owners and reserve. Rent and any deposit are agreed with the owner in your lease.",
    pgPriceOwner: "Owners",
    pgPriceOwnerText: "List properties and units and use the owner dashboard. Any platform fee for your account is shown in Settings before it applies.",
    pgPricePartner: "Partners",
    pgPricePartnerText: "Agent, developer and service partnerships are priced case by case and agreed in writing before launch.",
    pgPriceFree: "Free to start",
    pgPriceAsk: "Ask about pricing",
    pgHelpTitle: "Help & contact",
    pgHelpSub: "Answers for renters and owners. Still stuck? Email or call us and include the property or account email involved.",
    pgHelpQ1: "How do I reserve a home?",
    pgHelpA1: "Open the listing, choose a move-in date and stay length, and send the reservation. The owner confirms in messages before any lease or payment.",
    pgHelpQ2: "How do I list my property?",
    pgHelpA2: "Create an owner account, add the property and its units from the dashboard inventory, add photos and rent, then make it public.",
    pgHelpQ3: "How is rent paid and proved?",
    pgHelpA3: "Renters submit payment proof in the app; owners verify it in the rent roll and an EBM receipt can be attached to the record.",
    pgHelpQ4: "I forgot my password.",
    pgHelpA4: "Use the forgot-password link on the sign-in page; a reset email is sent to your account address.",
    pgHelpQ5: "A listing looks wrong or unsafe.",
    pgHelpA5: "Do not pay outside a confirmed lease. Report it to us by email with the listing link and we will review it.",
    pgContactUs: "Contact us",
    pgEmailUs: "Email us",
    pgCallUs: "Call us",
  },
  fr: {
    browse: "Parcourir",
    dashboard: "Tableau de bord",
    myProperty: "Mon bien",
    contracts: "Contrats",
    maintenance: "Entretien",
    signIn: "Se connecter",
    getStarted: "Commencer",
    signOut: "Se déconnecter",
    settings: "Paramètres",
    systemAdmin: "Administrateur système",
    available: "Disponible",
    occupied: "Occupé",
    perMonth: "/mois",
    bookProperty: "Réserver ce bien",
    loginToBook: "Connectez-vous pour réserver",
    contactOwner: "Contacter le propriétaire",
    sendMessage: "Envoyer le message",
    messageSent: "Message envoyé ✓",
    amenities: "Équipements",
    about: "À propos de ce bien",
    location: "Emplacement",
    back: "← Retour",
    loading: "Chargement…",
    noProperties: "Aucun bien trouvé",
    searchLocation: "Rechercher par quartier, ex. Kacyiru",
    search: "Rechercher",
    filters: "Filtres",
    clearFilters: "Effacer les filtres",
    availableProperties: "Biens disponibles",
    propertiesFound: "biens trouvés",
    propertyFound: "bien trouvé",
    bookingRequest: "Réserver / louer ce bien",
    bookingMessage: "Dites au propriétaire pourquoi vous souhaitez réserver ce bien…",
    submitBooking: "Envoyer la demande de réservation",
    bookingSuccess: "Demande de réservation envoyée !",
    category: "Catégorie",
    type: "Type",
    subcategory: "Sous-catégorie",
    minPrice: "Prix min.",
    maxPrice: "Prix max.",
    anyCategory: "Toute catégorie",
    anyType: "Tout type",
    anySubcategory: "Toute sous-catégorie",
    applyFilters: "Appliquer les filtres",
    reset: "Réinitialiser",
    done: "Terminé",
    longTermRentals: "Locations longue durée",
    heroTitle: "Trouvez votre chez-vous. Restez un moment.",
    heroSub: "Parcourez des biens locatifs longue durée vérifiés — appartements, maisons, studios et plus.",
    name: "Nom complet",
    email: "E-mail",
    password: "Mot de passe",
    language: "Langue",
    saveChanges: "Enregistrer",
    userSettings: "Paramètres du compte",
    changePassword: "Changer le mot de passe",
    newPassword: "Nouveau mot de passe",
    confirmPassword: "Confirmer le mot de passe",
    profileUpdated: "Profil mis à jour !",
    passwordUpdated: "Mot de passe mis à jour !",
    english: "Anglais",
    french: "Français",
    kinyarwanda: "Kinyarwanda",
    forgotPassword: "Mot de passe oublié ?",
    sendResetLink: "Envoyer le lien de réinitialisation",
    resetEmailSent: "Lien envoyé ! Vérifiez vos e-mails.",
    backToLogin: "Retour à la connexion",
    resetPassword: "Réinitialiser le mot de passe",
    prev: "Précédent",
    next: "Suivant",
    messages: "Messages",
    propertyLocation: "Emplacement du bien",
    openInMap: "Ouvrir la carte complète",
    profileInformation: "Informations du profil",
    home: "Accueil",
    browseHomes: "Parcourir les logements",
    howItWorks: "Comment ça marche",
    forOwners: "Pour les propriétaires",
    openApp: "Ouvrir l'application",
    profile: "Profil",
    primaryNav: "Navigation principale",
    terraviserHome: "Accueil TerraViser",
    accountMenuFor: "Menu du compte de {name}",
    unreadCount: "{count} non lus",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    more: "Plus",
    moreNavigation: "Plus de navigation",
    breadcrumb: "Fil d'Ariane",
    navigationFor: "Navigation {role}",
    roleHome: "Accueil TerraViser {role}",
    user: "Utilisateur",
    overview: "Aperçu",
    properties: "Biens",
    money: "Argent",
    leases: "Baux",
    analytics: "Analytique",
    myHome: "Mon logement",
    payRent: "Payer le loyer",
    repair: "Réparation",
    lease: "Bail",
    moderation: "Modération",
    paymentReviews: "Vérification des paiements",
    users: "Utilisateurs",
    compliance: "Conformité",
    health: "Santé du système",
    reports: "Rapports",
    renter: "Locataire",
    owner: "Propriétaire",
    addProperty: "Ajouter un bien",
    moneyRentRoll: "Argent · Suivi des loyers",
    systemAdmins: "Administrateurs système",
    footerTagline: "Trouvez une maison, un appartement ou une villa à louer — et gérez vos locations au même endroit.",
    marketplace: "Marché",
    aboutUs: "À propos",
    partnership: "Partenariat",
    careers: "Carrières",
    legal: "Mentions légales",
    privacyPolicy: "Politique de confidentialité",
    termsOfService: "Conditions d'utilisation",
    contact: "Contact",
    reportBug: "Signaler un bug / Assistance",
    allRightsReserved: "© {year} TerraViser. Tous droits réservés.",
    pageNotFound: "Page introuvable",
    pageNotFoundSub: "Ce lien n'existe pas ou a été déplacé.",
    tryAgain: "Réessayer",
    retry: "Réessayer",
    somethingWentWrong: "Une erreur s'est produite",
    cancel: "Annuler",
    save: "Enregistrer",
    saving: "Enregistrement…",
    saved: "✓ Enregistré",
    unsavedChanges: "Modifications non enregistrées",
    couldNotSave: "Impossible d'enregistrer — réessayez",
    failed: "Échec",
    edit: "Modifier",
    delete: "Supprimer",
    view: "Voir",
    share: "Partager",
    copied: "Copié !",
    copyLink: "Copier le lien",
    shareWhatsApp: "Partager sur WhatsApp",
    shareFacebook: "Partager sur Facebook",
    change: "Changer",
    open: "Ouvrir",
    review: "Vérifier",
    today: "Aujourd'hui",
    yesterday: "Hier",
    you: "Vous",
    any: "Tout",
    allHomes: "Tous les logements",
    house: "Maison",
    apartment: "Appartement",
    villa: "Villa",
    studio: "Studio",
    room: "Chambre",
    propertyType: "Type de bien",
    clearLocationSearch: "Effacer la recherche de lieu",
    searchByArea: "Rechercher par quartier",
    listYourProperty: "Publier votre bien",
    manageYourProperties: "Gérer vos biens",
    goToMyHome: "Aller à mon logement",
    reviewListings: "Vérifier les annonces",
    propertiesLoadError: "Les biens n'ont pas pu être chargés. Veuillez actualiser la page.",
    priceRangeInvalid: "Le prix minimum est supérieur au prix maximum. Baissez le minimum ou augmentez le maximum — le filtre de prix est en pause jusqu'à correction.",
    loadingHomes: "Chargement des logements…",
    searchHint: "Recherchez par quartier, ou filtrez par prix et type.",
    loadingProperties: "Chargement des biens…",
    propertiesUnavailable: "Biens indisponibles",
    tryAdjustFilters: "Essayez d'ajuster ou d'effacer vos filtres",
    propertyPages: "Pages des biens",
    minChip: "Min. {amount}",
    maxChip: "Max. {amount}",
    howTitle: "Louer, sans complications",
    forRenters: "Pour les locataires",
    stepSearchTitle: "Rechercher par quartier",
    stepSearchText: "Filtrez maisons, appartements et villas par emplacement, type et prix.",
    stepReserveTitle: "Réservez votre logement",
    stepReserveText: "Ouvrez une annonce, vérifiez les détails et envoyez votre demande au propriétaire.",
    stepPayTitle: "Payez et gardez la preuve",
    stepPayText: "Téléversez votre preuve de paiement et gardez votre reçu EBM avec votre dossier.",
    stepListTitle: "Publiez votre bien",
    stepListText: "Ajoutez photos, prix et équipements, puis publiez pour que les locataires le trouvent.",
    stepManageTitle: "Gérez demandes et baux",
    stepManageText: "Vérifiez les demandes de réservation et gardez baux et entretien au même endroit.",
    stepVerifyTitle: "Vérifiez le loyer, partagez les reçus",
    stepVerifyText: "Vérifiez la preuve de paiement, confirmez le loyer et joignez le reçu EBM.",
    whyTerraviser: "Pourquoi TerraViser",
    verifiedListings: "Annonces vérifiées",
    verifiedListingsText: "Logements longue durée publiés par leurs propriétaires, avec des prix mensuels clairs.",
    paymentProof: "Preuve de paiement",
    paymentProofText: "Les locataires téléversent la preuve ; les propriétaires la vérifient avant validation.",
    ebmReceipts: "Reçus EBM",
    ebmReceiptsText: "Les reçus restent joints au paiement, prêts à télécharger.",
    ownerCtaTitle: "Vous possédez une maison, un appartement ou une villa ?",
    ownerCtaText: "Publiez-la là où les locataires cherchent, puis gérez demandes, baux, entretien et loyer depuis un tableau de bord simple.",
    welcomeBack: "Bon retour sur TerraViser",
    loginSub: "Connectez-vous pour gérer logement, loyers, réparations et messages au même endroit.",
    createAccount: "Créer un compte",
    account: "Compte",
    loginCardSub: "Utilisez l'e-mail et le mot de passe de votre compte TerraViser.",
    emailAddress: "Adresse e-mail",
    signingIn: "Connexion…",
    newToTerraviser: "Nouveau sur TerraViser ?",
    invalidCredentials: "E-mail ou mot de passe invalide. Veuillez réessayer.",
    tooManyAttempts: "Trop de tentatives. Veuillez réessayer plus tard.",
    showPassword: "Afficher le mot de passe",
    hidePassword: "Masquer le mot de passe",
    registerTitle: "Créez votre compte TerraViser",
    registerSub: "Trouvez une maison, un appartement ou une villa à louer — ou publiez et gérez vos biens.",
    registerCardSub: "Cela prend une minute. Aucuns frais cachés.",
    fullNameRequired: "Nom complet *",
    emailRequired: "Adresse e-mail *",
    passwordRequired: "Mot de passe *",
    min6Placeholder: "6 caractères min.",
    atLeast6: "Au moins 6 caractères.",
    iAmA: "Je suis…",
    creatingAccount: "Création du compte…",
    alreadyHaveAccount: "Vous avez déjà un compte ?",
    enterFullName: "Veuillez saisir votre nom complet.",
    passwordMin6: "Le mot de passe doit contenir au moins 6 caractères.",
    emailExists: "Un compte avec cet e-mail existe déjà.",
    propertyOwner: "Propriétaire",
    forgotSub: "Saisissez l'e-mail de votre compte TerraViser et nous vous enverrons un lien de réinitialisation.",
    forgotCardSub: "Nous vous enverrons un lien pour définir un nouveau mot de passe.",
    sending: "Envoi…",
    conversations: "Conversations",
    inbox: "Boîte de réception",
    archived: "Archivées",
    searchConversations: "Rechercher des conversations",
    searchPropertyOrMessage: "Rechercher un bien ou un message",
    loadingConversations: "Chargement des conversations",
    noMatches: "Aucun résultat",
    noConversationsYet: "Aucune conversation pour le moment",
    nothingArchived: "Rien d'archivé",
    tryDifferentProperty: "Essayez un autre nom de bien.",
    ownerNoConv: "Quand un locataire demande des informations sur votre bien, la conversation apparaît ici.",
    renterNoConv: "Trouvez un logement qui vous plaît et écrivez au propriétaire pour commencer.",
    archivedHere: "Les conversations archivées apparaîtront ici.",
    viewMyProperties: "Voir mes biens",
    noPreviewYet: "Aucun aperçu pour le moment",
    archiveConvAbout: "Archiver la conversation sur {title}",
    restoreConvAbout: "Restaurer la conversation sur {title}",
    deleteConvAbout: "Supprimer la conversation sur {title}",
    conversationAbout: "Conversation sur {title}",
    conversation: "Conversation",
    selectConversation: "Sélectionnez une conversation",
    selectConversationSub: "Choisissez un bien à gauche pour lire et répondre.",
    backToConversations: "Retour aux conversations",
    aboutThisProperty: "{name} · à propos de ce bien",
    archiveConversation: "Archiver la conversation",
    archive: "Archiver",
    restoreConversation: "Restaurer la conversation",
    restore: "Restaurer",
    messageHistory: "Historique des messages",
    loadingMessages: "Chargement des messages…",
    noMessagesYet: "Aucun message pour le moment",
    noMessagesSub: "Dites bonjour et demandez la visite, le loyer ou les dates d'emménagement.",
    deleteThisMessage: "Supprimer ce message",
    conversationArchived: "Cette conversation est archivée.",
    messageAbout: "Message sur {title}",
    messagePerson: "Écrire à {name}…",
    sendingMessage: "Envoi du message",
    conversationsLoadError: "Vos conversations n'ont pas pu être chargées. Vérifiez votre connexion et réessayez.",
    conversationLoadError: "Cette conversation n'a pas pu être chargée.",
    failedToSend: "Échec de l'envoi",
    conversationArchivedToast: "Conversation archivée.",
    conversationRestored: "Conversation restaurée dans la boîte de réception.",
    deleteConversationConfirm: "Supprimer définitivement toute cette conversation pour les deux parties ?",
    conversationDeleted: "Conversation supprimée.",
    failedToDelete: "Échec de la suppression.",
    deleteMessageConfirm: "Supprimer ce message ? Cette action est irréversible.",
    failedDeleteMessage: "Échec de la suppression du message.",
    profileHint: "Nom, photo, emplacement",
    notifications: "Notifications",
    notificationsHint: "Ce dont nous vous informons",
    languageCurrency: "Langue et devise",
    security: "Sécurité",
    securityHint: "Mot de passe et connexion",
    platform: "Plateforme",
    ownerPagePayments: "Page propriétaire et paiements",
    payments: "Paiements",
    platformHint: "Frais et valeurs par défaut",
    ownerPaymentsHint: "Page publique, frais, suivi des loyers",
    payRentReceiptsHint: "Payer le loyer et reçus",
    dangerZone: "Zone de danger",
    dangerHint: "Se déconnecter, supprimer le compte",
    settingsSub: "Gérez votre profil, vos préférences et votre sécurité — compte {role}.",
    settingsSections: "Sections des paramètres",
    howYouAppear: "Comment vous apparaissez sur TerraViser.",
    uploading: "Téléversement…",
    changePhoto: "Changer la photo",
    changeProfilePhoto: "Changer la photo de profil",
    locationPlaceholder: "ex. Kigali, Rwanda",
    memberSince: "Membre depuis",
    accountId: "ID du compte",
    notificationsSub: "Choisissez ce dont TerraViser vous informe. Les préférences sont enregistrées sur votre compte.",
    newMessagesHint: "Nouveaux messages sur un bien.",
    rentPayments: "Paiements de loyer",
    paymentUpdates: "Mises à jour de paiement",
    ownerPaymentHint: "Preuve de paiement envoyée ou loyer dû.",
    renterPaymentHint: "Votre preuve de paiement vérifiée ou rejetée.",
    repairUpdates: "Mises à jour des réparations",
    repairHint: "Changements de statut de vos demandes de réparation.",
    maintenanceHint: "Demandes d'entretien nouvelles ou mises à jour.",
    bookingRequests: "Demandes de réservation",
    moderationQueue: "File de modération",
    bookingRequestsHint: "Un locataire demande à réserver votre bien.",
    moderationHint: "Annonces ou paiements en attente de vérification.",
    languageSub: "La langue s'applique immédiatement ; l'enregistrement la conserve sur votre compte pour tous les appareils.",
    defaultCurrency: "Devise par défaut",
    usDollar: "Dollar américain",
    rwandanFranc: "Franc rwandais",
    currencyHelp: "Les prix sont affichés dans cette devise lorsque la conversion s'applique.",
    securitySub: "Changez votre mot de passe. Vous resterez connecté sur cet appareil.",
    currentPassword: "Mot de passe actuel",
    repeatPassword: "Répéter le mot de passe",
    updating: "Mise à jour…",
    signedInAs: "Connecté en tant que",
    passwordsDoNotMatch: "Les mots de passe ne correspondent pas.",
    notAuthenticated: "Non authentifié",
    currentPasswordIncorrect: "Le mot de passe actuel est incorrect.",
    failedUpdatePassword: "Échec de la mise à jour du mot de passe.",
    notificationPrefsSaved: "Préférences de notification enregistrées.",
    ownerPageSaved: "Paramètres de la page propriétaire enregistrés.",
    renterPaymentsSub: "Loyer, preuve de paiement et reçus pour votre logement.",
    payRentHint: "Voyez ce qui est dû, envoyez la preuve et gardez votre reçu EBM.",
    currencyChangeHint: "{currency} — changez-la dans Langue et devise.",
    ownerPaymentsSub: "Votre page publique de propriétaire et le suivi de l'argent du loyer.",
    platformFeeNote: "Vos frais de plateforme sont de {fee} %.",
    publicOwnerPage: "Page publique du propriétaire",
    publicOwnerPageHint: "Les locataires peuvent ouvrir votre page et voir vos logements.",
    pageName: "Nom de la page",
    pageAddress: "Adresse de la page",
    yourNameSlug: "votre-nom",
    moneyRentRollHint: "Vérifiez les preuves, enregistrez les paiements, partagez les reçus EBM.",
    platformSub: "Frais et valeurs par défaut de la plateforme, pour tous les locataires et propriétaires.",
    platformSettings: "Paramètres de la plateforme",
    platformSettingsHint: "Frais de service, devise et langue par défaut.",
    paymentReviewsHint: "Vérifiez les preuves de loyer en attente.",
    dangerSub: "Actions qui terminent votre session ou votre compte.",
    signOutDeviceHint: "Se déconnecter de TerraViser sur cet appareil.",
    deleteAccount: "Supprimer le compte",
    deleteAccountHint: "La suppression est gérée par l'équipe TerraViser afin de clore correctement baux et paiements. Écrivez-nous depuis {email}.",
    requestDeletion: "Demander la suppression",
    deleteAccountSubject: "Supprimer mon compte TerraViser",
    propertyLoadError: "Ce bien n'a pas pu être chargé. Il est peut-être privé, archivé, ou votre connexion a été interrompue.",
    writeMessageToOwner: "Veuillez écrire un message au propriétaire.",
    messageSendFailed: "Le message n'a pas pu être envoyé. Votre texte est conservé — réessayez.",
    chooseMoveInDate: "Veuillez choisir votre date d'emménagement préférée.",
    chooseStayLength: "Veuillez choisir la durée de votre séjour.",
    writeShortMessage: "Veuillez écrire un court message au propriétaire.",
    reservationFailed: "La réservation a échoué. Veuillez réessayer.",
    propertyNotFound: "Bien introuvable",
    propertyNotFoundSub: "Cette annonce a peut-être été retirée ou archivée.",
    browseProperties: "Parcourir les biens",
    loginToBookSub: "Créez un compte ou connectez-vous pour envoyer une demande de réservation pour ce bien.",
    ownerReviewSoon: "Le propriétaire examinera votre demande bientôt.",
    messageTheOwner: "Écrire au propriétaire",
    afterReservingNote: "Après réservation, tous les détails du bien — y compris téléphone et adresse — sont fournis dans votre confirmation et votre compte.",
    moveInDate: "Date d'emménagement préférée *",
    stayLength: "Combien de temps souhaitez-vous rester ? *",
    monthCount: "{count} mois",
    monthsCount: "{count} mois",
    phoneOptional: "Téléphone (optionnel)",
    phonePlaceholder: "ex. +250 7XX XXX XXX",
    messageToOwner: "Message au propriétaire *",
    reserveHelperBoth: "Pour réserver, ajoutez une date d'emménagement et un message.",
    reserveHelperDate: "Pour réserver, ajoutez une date d'emménagement.",
    reserveHelperMessage: "Pour réserver, ajoutez un message au propriétaire.",
    signInToMessageOwner: "Connectez-vous pour envoyer un message au propriétaire.",
    writeMessagePlaceholder: "Écrire un message…",
    writeMessageHelper: "Écrivez un message ci-dessus pour pouvoir envoyer.",
    occupiedNotBookable: "Ce bien est actuellement occupé et non disponible à la réservation.",
    backToUnits: "← Retour aux unités",
    availableUnits: "Unités disponibles ({count})",
    getDirections: "Obtenir l'itinéraire",
    directionsHint: "Ouvrez l'adresse exacte dans votre application de cartes préférée pour l'itinéraire.",
    afterBookingNote: "Pour votre sécurité et celle du propriétaire, les échanges restent sur Terraviser. L'adresse exacte et l'itinéraire se débloquent dans votre compte une fois votre contrat actif.",
    approxAreaOnly: "Zone approximative uniquement",
    exactLocationLockedTitle: "Adresse exacte partagée une fois votre contrat actif",
    exactLocationLockedBody: "Pour protéger les propriétaires et garder chaque réservation couverte par Terraviser, l'adresse exacte, le repère sur la carte et l'itinéraire ne sont montrés qu'au propriétaire et aux locataires ayant un contrat actif pour ce logement. Écrivez ou réservez via Terraviser et le propriétaire organisera votre visite ici.",
    messageViaPlatform: "Écrire via Terraviser",
    exactAddress: "Adresse exacte",
    directionsNote: "Note d'itinéraire",
    welcomeName: "Bienvenue, {name}",
    dueThisMonth: "Dû ce mois-ci",
    noActiveLease: "Aucun bail actif",
    submitPaymentProof: "Envoyer la preuve de paiement",
    amount: "Montant",
    currency: "Devise",
    date: "Date",
    status: "Statut",
    actions: "Actions",
    title: "Titre",
    description: "Description",
    priority: "Priorité",
    low: "Faible",
    medium: "Moyenne",
    high: "Élevée",
    urgent: "Urgent",
    newRequest: "Nouvelle demande",
    submitRequest: "Envoyer la demande",
    noRequestsYet: "Aucune demande pour le moment",
    pending: "En attente",
    approved: "Approuvé",
    rejected: "Rejeté",
    verified: "Vérifié",
    paid: "Payé",
    overdue: "En retard",
    balance: "Solde",
    total: "Total",
    receipt: "Reçu",
    download: "Télécharger",
    upload: "Téléverser",
    requiredField: "Ce champ est requis.",
    loadFailedRetry: "Chargement impossible. Vérifiez votre connexion et réessayez.",
    getStartedFree: "{action} — c'est gratuit",
    lookingToRent: "Je cherche un logement à louer",
    listingHomesForRent: "Je publie des logements à louer",
    loginFailed: "Échec de connexion. Veuillez réessayer.",
    registrationFailed: "Échec de l'inscription. Veuillez réessayer.",
    resetEmailFailed: "Échec de l'envoi de l'e-mail de réinitialisation.",
    homeListed: "{count} logement publié — recherchez par quartier, ou filtrez par prix et type.",
    homesListed: "{count} logements publiés — recherchez par quartier, ou filtrez par prix et type.",
    pageNumber: "Page {count}",
    sharePropertyText: "{title} — Découvrez ce bien sur TerraViser !",
    onGoogleMaps: "{location} sur Google Maps",
    unit: "Unité",
    garage: "Garage",
    commercial: "Commercial",
    residential: "Résidentiel",
    detachedHouse: "Maison individuelle",
    moreCount: "+{count} de plus",
    opListings: "Logements",
    opAreasServed: "Zones desservies",
    opMemberSince: "Membre depuis {year}",
    opVerified: "Propriétaire vérifié",
    opServices: "Services",
    opAreas: "Zones",
    opFeaturedListings: "Logements",
    opNoListings: "Aucun logement public pour le moment.",
    opGridView: "Vue grille",
    opListView: "Vue liste",
    opCall: "Appeler",
    opEmailOwner: "E-mail",
    opSharePage: "Partager cette page",
    opLinkCopied: "Lien copié !",
    opScanQr: "Scannez pour ouvrir cette page",
    opReviews: "Avis",
    opResponse: "Réponse",
    opPoweredBy: "Propulsé par TerraViser",
    opPagePrivate: "Cette page est privée",
    opPagePrivateHint: "Le propriétaire n'a pas encore publié cette page.",
    opPageNotFound: "Page introuvable",
    opPageNotFoundHint: "Cette page de propriétaire n'existe pas ou n'est pas encore publiée.",
    opBackHome: "Retour à l'accueil",
    opContactOwner: "Contacter",
    opCustomize: "Personnalisez votre page",
    opCustomizeHint: "Concevez-la à votre goût — l'aperçu se met à jour en direct. Rien n'est public avant l'enregistrement avec la page activée.",
    opHeadline: "Accroche",
    opHeadlinePh: "ex. Des logements de qualité à Kigali, gérés avec soin",
    opBio: "À propos de vous",
    opBioPh: "Dites aux locataires qui vous êtes et comment vous travaillez…",
    opTheme: "Thème",
    opLayout: "Mise en page",
    opAccent: "Couleur d'accent",
    opAccentHint: "Remplace la couleur du thème sur les boutons et accents.",
    opUseThemeColor: "Utiliser la couleur du thème",
    opFont: "Style de police",
    opButtonStyle: "Coins des boutons",
    opCoverImage: "Image de couverture",
    opLogoImage: "Logo / photo",
    opImageUrlPh: "Collez un lien d'image (https://…)",
    opUploadImage: "Téléverser",
    opCommaHint: "Séparez par des virgules.",
    opServicesPh: "Gestion immobilière, Maintenance, Collecte des loyers",
    opAreasPh: "Kacyiru, Kimironko, Gisozi",
    opContactPrivacy: "Contact et confidentialité",
    opContactPrivacyHint: "Votre numéro et e-mail restent privés et ne sont jamais affichés sur votre page publique. Les locataires vous contactent via les messages et réservations Terraviser, pour que chaque accord reste couvert.",
    opPhone: "Numéro de téléphone",
    opWhatsAppNumber: "Numéro WhatsApp",
    opDisplayEmail: "E-mail public (optionnel)",
    opDisplayEmailHint: "Laissez vide pour afficher l'e-mail de votre compte une fois activé.",
    opShowPhone: "Afficher le téléphone (bouton d'appel)",
    opShowWhatsApp: "Afficher le bouton WhatsApp",
    opShowEmail: "Afficher le bouton e-mail",
    opShowStats: "Afficher les statistiques",
    opShowListings: "Afficher les logements",
    opSocialLinks: "Liens sociaux",
    opPreview: "Aperçu en direct",
    opViewPage: "Voir la page",
    opSlugTaken: "Cette adresse de page est déjà prise. Essayez-en une autre.",
    opSlugRequired: "Choisissez d'abord une adresse de page.",
    opThemeViolet: "Violet",
    opThemeEmerald: "Émeraude",
    opThemeNavy: "Bleu marine",
    opThemeSunset: "Coucher de soleil",
    opThemeMono: "Mono",
    opThemeSand: "Sable",
    opLayoutClassic: "Classique",
    opLayoutGallery: "Galerie",
    opLayoutMinimal: "Minimal",
    opLayoutBold: "Audacieux",
    opFontInter: "Inter",
    opFontSerif: "Serif élégant",
    opFontRounded: "Arrondi",
    opBtnPill: "Pilule",
    opBtnRounded: "Arrondi",
    opBtnSquare: "Carré",
    loadingYourHome: "Chargement de votre logement…",
    welcomeHome: "Bon retour, {name}",
    there: "à vous",
    leaseGlance: "Votre bail, vos paiements et réparations en un coup d'œil.",
    paymentHistoryNoLease: "Nous avons trouvé un historique de paiement, mais aucun bail actif n'est encore lié à votre compte — demandez au propriétaire de lier votre bail.",
    noActiveLeaseYet: "Vous n'avez pas encore de bail actif.",
    noLeaseHistoryKept: "Votre historique vérifié ci-dessous est conservé. Une fois le bail lié, l'envoi du loyer et la consultation du bail seront activés ici.",
    noLeaseAssign: "Quand un propriétaire vous attribue un logement, votre bail et loyer apparaîtront ici.",
    monthlyRent: "Loyer mensuel",
    leaseEnds: "Bail jusqu'au {date}",
    latestPayment: "Dernier paiement",
    noPaymentsYet: "Aucun paiement envoyé pour le moment",
    awaitingVerification: "En attente de vérification",
    awaitingVerificationHint: "Paiements que votre propriétaire n'a pas encore vérifiés",
    openRepairs: "Réparations ouvertes",
    openRepairsHint: "Demandes d'entretien en cours",
    submitRentPayment: "Envoyer le paiement du loyer",
    requestRepair: "Demander une réparation",
    viewMyLease: "Voir mon bail",
    noLeaseHelper: "L'envoi du loyer et la consultation du bail se débloquent une fois le bail lié.",
    noLeaseHelperHistory: "L'envoi du loyer et la consultation du bail se débloquent une fois le bail lié ; votre historique reste visible ci-dessus.",
    latestEbmReceipt: "Dernier reçu EBM",
    homeSummaryLoadError: "Le résumé de votre logement n'a pas pu être chargé.",
    loadingPortfolio: "Chargement de votre portefeuille…",
    helloName: "Bonjour, {name}",
    portfolioGlance: "Vos biens, loyers et réparations en un coup d'œil.",
    noPropertiesYet: "Aucun bien pour le moment",
    addFirstProperty: "Ajoutez votre premier bien pour commencer à recevoir des locataires.",
    addAProperty: "Ajouter un bien",
    occupiedCount: "{count} occupés",
    activeContracts: "Contrats actifs",
    verifiedRentCollected: "Loyer vérifié collecté",
    plusAmount: "Plus {amount}",
    allTimeVerified: "Depuis toujours, vérifiés uniquement",
    paymentsToVerify: "Paiements à vérifier",
    awaitingApproval: "En attente de votre approbation",
    manageProperties: "Gérer les biens",
    verifyPayments: "Vérifier les paiements",
    portfolioLoadError: "Le résumé de votre portefeuille n'a pas pu être chargé.",
    noData: "Aucune donnée.",
    loadingPlatformOverview: "Chargement de l'aperçu de la plateforme…",
    systemAdminAccounts: "{count} comptes administrateur système",
    verifiedRentRwf: "Loyer vérifié (RWF)",
    reportsPdfExport: "Rapports et export PDF",
    allProperties: "Tous les biens",
    allUsers: "Tous les utilisateurs",
    platformLoadError: "L'aperçu de la plateforme n'a pas pu être chargé.",
    maintenanceRequestTitle: "Envoyer une demande d'entretien",
    titleRequired: "Titre *",
    descriptionRequired: "Description *",
    maintTitlePlaceholder: "ex. Robinet de cuisine qui fuit",
    maintDescPlaceholder: "Décrivez le problème en détail…",
    maintTitleError: "Donnez un titre court, ex. « Robinet qui fuit ».",
    maintDescError: "Décrivez le problème et son emplacement.",
    completeHighlighted: "Veuillez remplir les champs surlignés.",
    submissionFailed: "Échec de l'envoi.",
    photosOptional: "Photos (optionnel)",
    maintenancePhoto: "Photo d'entretien",
    removePhoto: "Retirer la photo",
    photosSelected: "{count} photo(s) sélectionnée(s) — touchez pour changer",
    takePhotoOrGallery: "Prendre une photo ou choisir dans la galerie",
    updatingDots: "Mise à jour…",
    submittingDots: "Envoi…",
    updateRequest: "Mettre à jour la demande",
    loadingPayments: "Chargement des paiements…",
    noActiveContract: "Aucun contrat actif au dossier",
    nothingSubmittedYet: "Rien d'envoyé pour le moment",
    balanceThisMonth: "Solde ce mois-ci",
    dueBy: "À payer avant le {date}",
    dueByPending: "À payer avant le {date} · preuve de {amount} en attente",
    submitProofOfPayment: "Envoyer la preuve de paiement",
    monthPayingFor: "Mois payé *",
    amountPaid: "Montant payé *",
    notesOptional: "Notes (optionnel)",
    notesPlaceholder: "Réf. de transfert, banque, etc.",
    proofOfPaymentRequired: "Preuve de paiement *",
    proofHelp: "Photo ou PDF de votre reçu MoMo, bancaire ou espèces. Sur votre téléphone, prenez une photo ou choisissez dans la galerie/fichiers.",
    selectedFile: " Sélectionné : {name}",
    submitPayment: "Envoyer le paiement",
    noPaymentsYetTitle: "Aucun paiement pour le moment",
    submitFirstProof: "Envoyez votre première preuve de loyer ci-dessus.",
    paymentHistory: "Historique des paiements",
    month: "Mois",
    receipts: "Reçus",
    proofPending: "Preuve en attente",
    reasonLabel: "Raison : {reason}",
    proof: "Preuve",
    ebmReceipt: "Reçu EBM",
    noLeaseToPay: "Aucun bail actif trouvé, il n'y a donc pas encore de propriétaire à payer.",
    failedSubmitPayment: "Échec de l'envoi du paiement.",
    paymentsLoadError: "Vos paiements n'ont pas pu être chargés.",
    enterAmountPaid: "Saisissez le montant payé.",
    attachProof: "Joignez la preuve de paiement (capture, reçu ou bordereau).",
    paymentSubmitted: "Paiement envoyé. Votre propriétaire le vérifiera.",
    propertyPortfolio: "Portefeuille de biens",
    portfolioEmpty: "Votre portefeuille est vide",
    viewFinancials: "Voir les finances",
    loadingRentRoll: "Chargement du suivi des loyers…",
    expectedThisMonth: "Attendu ce mois-ci",
    proofsToVerify: "Preuves à vérifier",
    proofVerificationQueue: "File de vérification des preuves",
    verifyPaymentProofs: "Vérifier les preuves de paiement",
    filterByStatus: "Filtrer par statut",
    noRentRollRows: "Aucune ligne de suivi des loyers",
    recordPayment: "Enregistrer un paiement",
    ebmReceiptsMissing: "Reçus EBM manquants",
    loadingLeases: "Chargement des baux…",
    noLeasesCategory: "Aucun bail dans cette catégorie",
    loadingMaintenance: "Chargement de l'entretien…",
    urgentRepairs: "Réparations urgentes",
    inProgress: "En cours",
    resolved: "Résolu",
    noMaintenanceRequests: "Aucune demande d'entretien",
    loadingYourLease: "Chargement de votre bail…",
    leaseAgreement: "Contrat de bail",
    securityDeposit: "Dépôt de garantie",
    startDate: "Date de début",
    endDate: "Date de fin",
    loadingRequests: "Chargement des demandes…",
    noMaintenanceYet: "Aucune demande d'entretien pour le moment",
    loadingModeration: "Chargement de la file de modération…",
    queueClear: "File vide",
    listingsAwaitingVerification: "Annonces en attente de vérification",
    loadingPaymentReviews: "Chargement des vérifications de paiement…",
    nothingToReview: "Rien à vérifier",
    paymentsAwaitingVerification: "Paiements en attente de vérification",
    loadingCompliance: "Chargement de la conformité…",
    ebmCompliance: "Conformité EBM",
    missingEbmReceipts: "Reçus EBM manquants",
    fullyCompliant: "Entièrement conforme",
    verifiedMissingEbm: "Paiements vérifiés sans reçu EBM",
    checkingFirestore: "Vérification de Firestore…",
    yourConnection: "Votre connexion",
    fileStorage: "Stockage de fichiers (R2)",
    loadingPlatformSettings: "Chargement des paramètres de la plateforme…",
    loadingUsers: "Chargement des utilisateurs…",
    noUsersGroup: "Aucun utilisateur dans ce groupe",
    searchPropertiesPlaceholder: "Rechercher des biens par nom ou emplacement…",
    invSub: "Biens, unités, occupation et état des loyers au même endroit.",
    invAddProperty: "Ajouter un bien",
    invAddUnit: "Ajouter une unité",
    invUnits: "Unités",
    invOccupancy: "Occupation",
    invVacant: "Vacant",
    invVacancy: "Vacance",
    invPropertiesStat: "Biens",
    invRentPotential: "Loyer mensuel potentiel",
    invSearchPh: "Rechercher un bien, une unité, un quartier ou un locataire…",
    invAllStatuses: "Tous les statuts",
    invAllOccupancy: "Toute occupation",
    invPartial: "Partiellement occupé",
    invFull: "Entièrement occupé",
    invNoUnits: "Aucune unité",
    invTableView: "Tableau",
    invCardsView: "Cartes",
    invPropertyCol: "Bien",
    invRentCol: "Loyer / mois",
    invLeaseCol: "Bail et loyer",
    invActionsCol: "Actions",
    invManageUnits: "Gérer les unités",
    invEditProperty: "Modifier le bien",
    invArchiveProperty: "Archiver le bien",
    invRestoreProperty: "Restaurer le bien",
    invViewPublic: "Voir la page publique",
    invFinance: "Argent et loyers",
    invNoResults: "Aucun bien ne correspond à votre recherche ou à vos filtres.",
    invClearSearch: "Effacer la recherche et les filtres",
    invShowing: "Affichage de {shown} sur {total}",
    invSelected: "{count} sélectionné(s)",
    invBulkArchive: "Archiver la sélection",
    invExportCsv: "Exporter CSV",
    invClearSelection: "Effacer la sélection",
    invSelectProperty: "Sélectionner {name}",
    invSelectAll: "Tout sélectionner",
    invArchiveConfirm: "Archiver {name} ainsi que ses unités, baux et paiements ? Vous pourrez restaurer le bien plus tard.",
    invBulkArchiveConfirm: "Archiver les {count} biens sélectionnés et leurs dossiers liés ?",
    invArchivedToast: "Bien archivé",
    invRestoredToast: "Bien restauré",
    invArchiveFailed: "Échec de l'archivage. Réessayez.",
    invLoadError: "Votre inventaire n'a pas pu être chargé.",
    invUnitsLoadWarn: "Certaines unités n'ont pas pu être chargées ; les totaux peuvent être incomplets.",
    invEmptySub: "Ajoutez votre premier bien, puis ses unités pour suivre l'occupation, les baux et les loyers.",
    invUnitCount: "{occupied} unités occupées sur {total}",
    invNoLease: "Aucun bail actif",
    invLeaseActive: "Bail actif",
    invLeaseNotice: "Bail en préavis",
    invRentPaid: "Loyer payé ce mois",
    invRentOverdue: "Loyer en retard",
    invRentPending: "Preuve de paiement à vérifier",
    invRentDue: "Loyer dû ce mois",
    invReserved: "Réservé",
    invDraft: "Brouillon",
    invMaintenanceHold: "En maintenance",
    invVacating: "En départ",
    invEditUnit: "Modifier l'unité",
    invArchiveUnit: "Archiver l'unité",
    invUnitArchived: "Unité archivée",
    invAddFirstUnit: "Ajouter votre première unité",
    invUnitsOf: "Unités de {name}",
    invSortNewest: "Plus récents d'abord",
    invSortName: "Nom A–Z",
    invSortRent: "Loyer décroissant",
    invSortVacancy: "Plus vacants d'abord",
    invPublic: "Public",
    invPrivate: "Non public",
    invSortBy: "Trier par",
    invStatusFilter: "Filtre de statut",
    invOccupancyFilter: "Filtre d'occupation",
    invViewMode: "Mode d'affichage",
    pgPricing: "Tarifs",
    pgHelp: "Aide",
    pgAboutTitle: "La location au Rwanda, claire et gérée",
    pgAboutSub: "TerraViser aide les locataires à trouver une maison, un appartement ou une villa, et aide les propriétaires à gérer unités, baux, loyers et réparations au même endroit.",
    pgAboutWhat: "Ce que fait TerraViser",
    pgAboutFind: "Trouver un logement",
    pgAboutFindText: "Parcourez les annonces publiques, comparez loyer et emplacement, puis écrivez au propriétaire ou réservez.",
    pgAboutManage: "Gérer les locations",
    pgAboutManageText: "Les propriétaires suivent biens et unités, occupation, baux, preuves de loyer et demandes de réparation depuis un seul tableau de bord.",
    pgAboutTrust: "Garder les traces",
    pgAboutTrustText: "Messages, contrats, preuves de paiement et reçus restent liés à la location, pour que chaque partie puisse vérifier.",
    pgAboutCta: "Commencez par chercher un logement ou publiez un bien que vous possédez.",
    pgWorkTitle: "Travailler avec TerraViser",
    pgWorkSub: "Nous sommes une petite équipe basée au Rwanda qui crée des outils de location pour locataires et propriétaires. Aucun poste n'est ouvert pour le moment — présentez-vous et nous garderons votre message pour la prochaine ouverture.",
    pgWorkRoles: "Postes que nous recrutons",
    pgWorkRoleEng: "Ingénierie",
    pgWorkRoleEngText: "Produit web et mobile : annonces, outils propriétaires, preuves de paiement et messagerie.",
    pgWorkRoleOps: "Opérations immobilières",
    pgWorkRoleOpsText: "Qualité des annonces, accueil des propriétaires et vérification des logements.",
    pgWorkRoleSupport: "Réussite client",
    pgWorkRoleSupportText: "Aider locataires et propriétaires en anglais, français et kinyarwanda, et transformer les problèmes répétés en corrections produit.",
    pgWorkCulture: "Notre façon de travailler",
    pgWorkCulture1: "Petite équipe, retours directs, décisions proches du client.",
    pgWorkCulture2: "Livrer, vérifier avec de vrais utilisateurs, puis améliorer — aucune annonce avant la preuve.",
    pgWorkCulture3: "Le Rwanda d'abord : prix, langues et habitudes de paiement adaptés à la location ici.",
    pgWorkApply: "Postuler par e-mail",
    pgWorkApplyText: "Envoyez votre CV et une courte note sur le poste visé et ce que vous avez construit ou géré.",
    pgPartnerTitle: "Devenir partenaire de TerraViser",
    pgPartnerSub: "Apportez des logements, des bâtiments ou des services aux locataires et propriétaires qui gèrent déjà leurs locations ici. Dites-nous ce que vous proposez ; nous convenons des conditions par écrit avant tout frais ou promesse.",
    pgPartnerAgents: "Agents et courtiers",
    pgPartnerAgentsText: "Publiez et gérez les logements de vos clients, gardez demandes et réservations dans une seule boîte.",
    pgPartnerOwners: "Propriétaires et gestionnaires",
    pgPartnerOwnersText: "Gérez unités, occupation, baux, preuves de loyer et réparations depuis le tableau de bord propriétaire, avec une page publique.",
    pgPartnerDevs: "Promoteurs et résidences",
    pgPartnerDevsText: "Mettez un bâtiment ou une résidence en ligne unité par unité, pour que les logements vacants soient trouvés et réservés.",
    pgPartnerBanks: "Banques et services",
    pgPartnerBanksText: "Crédit, assurance, maintenance et services demandés par locataires et propriétaires à l'emménagement.",
    pgPartnerBenefits: "Ce que vous obtenez",
    pgPartnerBenefit1: "Une annonce publique ou une page propriétaire que les locataires peuvent trouver et partager.",
    pgPartnerBenefit2: "Un seul endroit pour messages, réservations, baux et preuves de paiement.",
    pgPartnerBenefit3: "Conditions convenues par écrit d'abord — aucune commission ni frais surprise.",
    pgPartnerProcess: "Comment ça commence",
    pgPartnerStep1: "Dites-nous qui vous êtes et ce que vous voulez publier ou proposer.",
    pgPartnerStep2: "Nous répondons avec l'adéquation, les conditions et les éventuels frais par écrit.",
    pgPartnerStep3: "Vous approuvez, nous créons vos annonces ou votre page, et vous commencez à recevoir des demandes.",
    pgPartnerForm: "Demande de partenariat",
    pgPartnerName: "Votre nom",
    pgPartnerType: "Type de partenaire",
    pgPartnerMsg: "Que voulez-vous publier ou proposer ?",
    pgPartnerSend: "Envoyer la demande",
    pgPartnerMailNote: "Ceci ouvre votre application e-mail vers notre boîte partenariats.",
    pgPricingTitle: "Des tarifs simples, convenus avant de payer",
    pgPricingSub: "La consultation et la création de compte sont gratuites. Si des frais s'appliquent un jour à votre location, ils vous sont montrés et convenus par écrit d'abord — jamais ajoutés après coup.",
    pgPriceRenter: "Locataires",
    pgPriceRenterText: "Cherchez un logement, écrivez aux propriétaires et réservez. Le loyer et la caution sont convenus avec le propriétaire dans votre bail.",
    pgPriceOwner: "Propriétaires",
    pgPriceOwnerText: "Publiez biens et unités et utilisez le tableau de bord propriétaire. Tous frais de plateforme pour votre compte sont affichés dans les Paramètres avant de s'appliquer.",
    pgPricePartner: "Partenaires",
    pgPricePartnerText: "Les partenariats agents, promoteurs et services sont tarifés au cas par cas et convenus par écrit avant le lancement.",
    pgPriceFree: "Gratuit pour commencer",
    pgPriceAsk: "Demander les tarifs",
    pgHelpTitle: "Aide et contact",
    pgHelpSub: "Réponses pour locataires et propriétaires. Toujours bloqué ? Écrivez-nous ou appelez-nous en indiquant le bien ou l'e-mail du compte concerné.",
    pgHelpQ1: "Comment réserver un logement ?",
    pgHelpA1: "Ouvrez l'annonce, choisissez une date d'emménagement et une durée, puis envoyez la réservation. Le propriétaire confirme par message avant tout bail ou paiement.",
    pgHelpQ2: "Comment publier mon bien ?",
    pgHelpA2: "Créez un compte propriétaire, ajoutez le bien et ses unités depuis l'inventaire du tableau de bord, ajoutez photos et loyer, puis rendez-le public.",
    pgHelpQ3: "Comment le loyer est-il payé et prouvé ?",
    pgHelpA3: "Les locataires envoient la preuve de paiement dans l'app ; les propriétaires la vérifient dans le registre des loyers et un reçu EBM peut être joint.",
    pgHelpQ4: "J'ai oublié mon mot de passe.",
    pgHelpA4: "Utilisez le lien mot de passe oublié sur la page de connexion ; un e-mail de réinitialisation est envoyé à votre adresse.",
    pgHelpQ5: "Une annonce semble fausse ou dangereuse.",
    pgHelpA5: "Ne payez pas en dehors d'un bail confirmé. Signalez-la par e-mail avec le lien de l'annonce et nous l'examinerons.",
    pgContactUs: "Contactez-nous",
    pgEmailUs: "Écrivez-nous",
    pgCallUs: "Appelez-nous",
  },
  rw: {
    browse: "Reba",
    dashboard: "Ikibaho",
    myProperty: "Inzu yanjye",
    contracts: "Amasezerano",
    maintenance: "Isanura",
    signIn: "Injira",
    getStarted: "Tangira",
    signOut: "Sohoka",
    settings: "Igenamiterere",
    systemAdmin: "Umuyobozi wa sisitemu",
    available: "Iboneka",
    occupied: "Yatujwe",
    perMonth: "/ukwezi",
    bookProperty: "Fata iyi nzu",
    loginToBook: "Injira kugira ngo ufate",
    contactOwner: "Vugisha nyir'inzu",
    sendMessage: "Ohereza ubutumwa",
    messageSent: "Ubutumwa bwoherejwe ✓",
    amenities: "Ibikoresho",
    about: "Ibyerekeye iyi nzu",
    location: "Aho iherereye",
    back: "← Subira inyuma",
    loading: "Birimo gutegurwa…",
    noProperties: "Nta nzu ibonetse",
    searchLocation: "Shakisha akarere, urugero Kacyiru",
    search: "Shakisha",
    filters: "Muyunguruzi",
    clearFilters: "Siba muyunguruzi",
    availableProperties: "Inzu ziboneka",
    propertiesFound: "inzu zibonetse",
    propertyFound: "inzu ibonetse",
    bookingRequest: "Fata / kodesha iyi nzu",
    bookingMessage: "Bwira nyir'inzu impamvu ushaka gufata iyi nzu…",
    submitBooking: "Ohereza ubusabe bwo gufata",
    bookingSuccess: "Ubusabe bwo gufata bwoherejwe!",
    category: "Icyiciro",
    type: "Ubwoko",
    subcategory: "Icyiciro gito",
    minPrice: "Igiciro gito",
    maxPrice: "Igiciro kinini",
    anyCategory: "Icyiciro icyo ari cyo cyose",
    anyType: "Ubwoko ubwo ari bwo bwose",
    anySubcategory: "Icyiciro gito icyo ari cyo cyose",
    applyFilters: "Koresha muyunguruzi",
    reset: "Subiza ku ntangiriro",
    done: "Byarangiye",
    longTermRentals: "Gukodesha igihe kirekire",
    heroTitle: "Shaka aho utura. Mara igihe.",
    heroSub: "Reba inzu zo gukodesha igihe kirekire zemejwe — amazu, inzu, studio n'ibindi.",
    name: "Amazina yuzuye",
    email: "Imeyili",
    password: "Ijambo ry'ibanga",
    language: "Ururimi",
    saveChanges: "Bika impinduka",
    userSettings: "Igenamiterere rya konti",
    changePassword: "Hindura ijambo ry'ibanga",
    newPassword: "Ijambo ry'ibanga rishya",
    confirmPassword: "Emeza ijambo ry'ibanga",
    profileUpdated: "Umwirondoro wavuguruwe!",
    passwordUpdated: "Ijambo ry'ibanga ryahinduwe!",
    english: "Icyongereza",
    french: "Igifaransa",
    kinyarwanda: "Ikinyarwanda",
    forgotPassword: "Wibagiwe ijambo ry'ibanga?",
    sendResetLink: "Ohereza ihuza ryo guhindura",
    resetEmailSent: "Ihuza ryoherejwe! Reba imeyili yawe.",
    backToLogin: "Subira aho winjirira",
    resetPassword: "Hindura ijambo ry'ibanga",
    prev: "Ibanze",
    next: "Ikurikira",
    messages: "Ubutumwa",
    propertyLocation: "Aho inzu iherereye",
    openInMap: "Fungura ikarita yose",
    profileInformation: "Amakuru y'umwirondoro",
    home: "Ahabanza",
    browseHomes: "Reba inzu",
    howItWorks: "Uko bikora",
    forOwners: "Ku banyir'inzu",
    openApp: "Fungura porogaramu",
    profile: "Umwirondoro",
    primaryNav: "Iyoboranyendo nyamukuru",
    terraviserHome: "Ahabanza ha TerraViser",
    accountMenuFor: "Ibikubiye muri konti ya {name}",
    unreadCount: "{count} bitarasomwa",
    openMenu: "Fungura ibikubiyemo",
    closeMenu: "Funga ibikubiyemo",
    more: "Ibindi",
    moreNavigation: "Iyoboranyendo ry'inyongera",
    breadcrumb: "Inzira",
    navigationFor: "Iyoboranyendo rya {role}",
    roleHome: "Ahabanza ha TerraViser {role}",
    user: "Ukoresha",
    overview: "Incamake",
    properties: "Inzu",
    money: "Amafaranga",
    leases: "Amasezerano yo gukodesha",
    analytics: "Isesengura",
    myHome: "Inzu yanjye",
    payRent: "Ishyura ubukode",
    repair: "Isanura",
    lease: "Amasezerano yo gukodesha",
    moderation: "Igenzura",
    paymentReviews: "Isuzuma ry'ubwishyu",
    users: "Abakoresha",
    compliance: "Kubahiriza amategeko",
    health: "Ubuzima bwa sisitemu",
    reports: "Raporo",
    renter: "Ukodesha",
    owner: "Nyir'inzu",
    addProperty: "Ongeraho inzu",
    moneyRentRoll: "Amafaranga · Urutonde rw'ubukode",
    systemAdmins: "Abayobozi ba sisitemu",
    footerTagline: "Shaka inzu, apartema cyangwa vila yo gukodesha — unacunge ubukode bwawe ahantu hamwe.",
    marketplace: "Isoko",
    aboutUs: "Ibyerekeye twe",
    partnership: "Ubufatanye",
    careers: "Akazi",
    legal: "Amategeko",
    privacyPolicy: "Politiki y'ibanga",
    termsOfService: "Amategeko y'imikoreshereze",
    contact: "Twandikire",
    reportBug: "Tanga ikibazo / Ubufasha",
    allRightsReserved: "© {year} TerraViser. Uburenganzira bwose burabitswe.",
    pageNotFound: "Urupapuro ntirubonetse",
    pageNotFoundSub: "Iyo huza ntibaho cyangwa ryimuwe.",
    tryAgain: "Ongera ugerageze",
    retry: "Ongera ugerageze",
    somethingWentWrong: "Habaye ikibazo",
    cancel: "Hagarika",
    save: "Bika",
    saving: "Birimo kubikwa…",
    saved: "✓ Byabitswe",
    unsavedChanges: "Impinduka zitarabikwa",
    couldNotSave: "Ntibyabashije kubikwa — ongera ugerageze",
    failed: "Byanze",
    edit: "Hindura",
    delete: "Siba",
    view: "Reba",
    share: "Sangiza",
    copied: "Byakoporowe!",
    copyLink: "Koporora ihuza",
    shareWhatsApp: "Sangiza kuri WhatsApp",
    shareFacebook: "Sangiza kuri Facebook",
    change: "Hindura",
    open: "Fungura",
    review: "Suzuma",
    today: "Uyu munsi",
    yesterday: "Ejo",
    you: "Wowe",
    any: "Byose",
    allHomes: "Inzu zose",
    house: "Inzu",
    apartment: "Apartema",
    villa: "Vila",
    studio: "Studio",
    room: "Icyumba",
    propertyType: "Ubwoko bw'inzu",
    clearLocationSearch: "Siba ishakisha ry'aho",
    searchByArea: "Shakisha akarere",
    listYourProperty: "Shyira inzu yawe ku isoko",
    manageYourProperties: "Cunga inzu zawe",
    goToMyHome: "Jya ku nzu yanjye",
    reviewListings: "Suzuma inzu zashyizweho",
    propertiesLoadError: "Inzu ntizabashije kuzanwa ubu. Ongera ufungure urupapuro.",
    priceRangeInvalid: "Igiciro gito kiruta igiciro kinini. Gabanya igito cyangwa wongere ikinini — muyunguruzi w'ibiciro uhagaritswe kugeza bikozwe.",
    loadingHomes: "Inzu zirimo kuzanwa…",
    searchHint: "Shakisha akarere, cyangwa uyungurure ukurikije igiciro n'ubwoko.",
    loadingProperties: "Inzu zirimo kuzanwa…",
    propertiesUnavailable: "Inzu ntiziboneka",
    tryAdjustFilters: "Gerageza guhindura cyangwa gusiba muyunguruzi",
    propertyPages: "Impapuro z'inzu",
    minChip: "Igito {amount}",
    maxChip: "Ikinini {amount}",
    howTitle: "Gukodesha, nta kuzenguruka",
    forRenters: "Ku bakodesha",
    stepSearchTitle: "Shakisha akarere",
    stepSearchText: "Yungurura inzu, apartema na vila ukurikije aho ziherereye, ubwoko n'igiciro.",
    stepReserveTitle: "Fata aho utura",
    stepReserveText: "Fungura inzu, reba ibisobanuro wohereze ubusabe kuri nyir'inzu.",
    stepPayTitle: "Ishyura ubike gihamya",
    stepPayText: "Shyiraho gihamya y'ubwishyu ubike fagitire ya EBM hamwe n'inyandiko zawe.",
    stepListTitle: "Shyira inzu yawe ku isoko",
    stepListText: "Ongeraho amafoto, igiciro n'ibikoresho, ubishyire ku isoko kugira ngo abakodesha babibone.",
    stepManageTitle: "Cunga ubusabe n'amasezerano",
    stepManageText: "Suzuma ubusabe bwo gufata ubike amasezerano n'isanura ahantu hamwe.",
    stepVerifyTitle: "Emeza ubukode, sangiza fagitire",
    stepVerifyText: "Suzuma gihamya y'ubwishyu, emeza ubukode ushyireho fagitire ya EBM.",
    whyTerraviser: "Impamvu TerraViser",
    verifiedListings: "Inzu zemejwe",
    verifiedListingsText: "Inzu zo gukodesha igihe kirekire zashyizweho na banyirazo, ibiciro by'ukwezi bisobanutse.",
    paymentProof: "Gihamya y'ubwishyu",
    paymentProofText: "Abakodesha bashyiraho gihamya; abanyir'inzu barayisuzuma mbere yo kwemerwa.",
    ebmReceipts: "Fagitire za EBM",
    ebmReceiptsText: "Fagitire ziguma ku nyandiko y'ubwishyu, ziteguye gukururwa.",
    ownerCtaTitle: "Ufite inzu, apartema cyangwa vila?",
    ownerCtaText: "Yishyire aho abakodesha bashakisha, ucunge ubusabe, amasezerano, isanura n'ubukode ahantu hamwe horoshye.",
    welcomeBack: "Murakaza neza kuri TerraViser",
    loginSub: "Injira ucunge inzu, ubwishyu bw'ubukode, isanura n'ubutumwa ahantu hamwe.",
    createAccount: "Fungura konti",
    account: "Konti",
    loginCardSub: "Koresha imeyili n'ijambo ry'ibanga bya konti yawe ya TerraViser.",
    emailAddress: "Aderesi ya imeyili",
    signingIn: "Birimo kwinjira…",
    newToTerraviser: "Uri mushya kuri TerraViser?",
    invalidCredentials: "Imeyili cyangwa ijambo ry'ibanga si byo. Ongera ugerageze.",
    tooManyAttempts: "Ugerageje inshuro nyinshi. Ongera ugerageze nyuma.",
    showPassword: "Erekana ijambo ry'ibanga",
    hidePassword: "Hisha ijambo ry'ibanga",
    registerTitle: "Fungura konti yawe ya TerraViser",
    registerSub: "Shaka inzu, apartema cyangwa vila yo gukodesha — cyangwa ushyire ku isoko ucunge inzu zawe.",
    registerCardSub: "Bifata umunota umwe. Nta mafaranga ahishe.",
    fullNameRequired: "Amazina yuzuye *",
    emailRequired: "Aderesi ya imeyili *",
    passwordRequired: "Ijambo ry'ibanga *",
    min6Placeholder: "Nibura inyuguti 6",
    atLeast6: "Nibura inyuguti 6.",
    iAmA: "Ndi…",
    creatingAccount: "Konti irimo gufungurwa…",
    alreadyHaveAccount: "Usanganywe konti?",
    enterFullName: "Andika amazina yawe yuzuye.",
    passwordMin6: "Ijambo ry'ibanga rigomba kugira nibura inyuguti 6.",
    emailExists: "Konti ifite iyi imeyili irasanzweho.",
    propertyOwner: "Nyir'inzu",
    forgotSub: "Andika imeyili ya konti yawe ya TerraViser tukohereze ihuza ryo guhindura ijambo ry'ibanga.",
    forgotCardSub: "Tuzakohereza ihuza ryo gushyiraho ijambo ry'ibanga rishya.",
    sending: "Birimo koherezwa…",
    conversations: "Ibiganiro",
    inbox: "Agasanduku k'ubutumwa",
    archived: "Byabitswe",
    searchConversations: "Shakisha ibiganiro",
    searchPropertyOrMessage: "Shakisha inzu cyangwa ubutumwa",
    loadingConversations: "Ibiganiro birimo kuzanwa",
    noMatches: "Nta byabonetse",
    noConversationsYet: "Nta biganiro birabaho",
    nothingArchived: "Nta byabitswe",
    tryDifferentProperty: "Gerageza izina ry'inzu ritandukanye.",
    ownerNoConv: "Umukodesha naramuka abajije ku nzu yawe, ikiganiro kizagaragara hano.",
    renterNoConv: "Shaka inzu ukunda wandikire nyir'inzu utangire.",
    archivedHere: "Ibiganiro byabitswe bizagaragara hano.",
    viewMyProperties: "Reba inzu zanjye",
    noPreviewYet: "Nta kerekanwa birabaho",
    archiveConvAbout: "Bika ikiganiro cya {title}",
    restoreConvAbout: "Subiza ikiganiro cya {title}",
    deleteConvAbout: "Siba ikiganiro cya {title}",
    conversationAbout: "Ikiganiro cya {title}",
    conversation: "Ikiganiro",
    selectConversation: "Hitamo ikiganiro",
    selectConversationSub: "Hitamo inzu ibumoso usome usubize.",
    backToConversations: "Subira ku biganiro",
    aboutThisProperty: "{name} · ku bijyanye n'iyi nzu",
    archiveConversation: "Bika ikiganiro",
    archive: "Bika",
    restoreConversation: "Subiza ikiganiro",
    restore: "Subiza",
    messageHistory: "Amateka y'ubutumwa",
    loadingMessages: "Ubutumwa burimo kuzanwa…",
    noMessagesYet: "Nta butumwa birabaho",
    noMessagesSub: "Banza usuhuze ubaze gusura, ubukode, cyangwa itariki yo kwinjira.",
    deleteThisMessage: "Siba ubu butumwa",
    conversationArchived: "Iki kiganiro cyabitswe.",
    messageAbout: "Ubutumwa ku bijyanye na {title}",
    messagePerson: "Andikira {name}…",
    sendingMessage: "Ubutumwa burimo koherezwa",
    conversationsLoadError: "Ibiganiro byawe ntibyabashije kuzanwa. Reba umurongo wawe ongera ugerageze.",
    conversationLoadError: "Iki kiganiro nticyabashije kuzanwa.",
    failedToSend: "Kohereza byanze",
    conversationArchivedToast: "Ikiganiro cyabitswe.",
    conversationRestored: "Ikiganiro cyasubijwe mu gasanduku.",
    deleteConversationConfirm: "Siba burundu iki kiganiro cyose ku mpande zombi?",
    conversationDeleted: "Ikiganiro cyasibwe.",
    failedToDelete: "Gusiba byanze.",
    deleteMessageConfirm: "Siba ubu butumwa? Ntibishobora gusubizwa inyuma.",
    failedDeleteMessage: "Gusiba ubutumwa byanze.",
    profileHint: "Izina, ifoto, aho uri",
    notifications: "Imenyesha",
    notificationsHint: "Ibyo tukumenyesha",
    languageCurrency: "Ururimi n'ifaranga",
    security: "Umutekano",
    securityHint: "Ijambo ry'ibanga no kwinjira",
    platform: "Urubuga",
    ownerPagePayments: "Urupapuro rwa nyir'inzu n'ubwishyu",
    payments: "Ubwishyu",
    platformHint: "Amafaranga y'urubuga n'ibisanzwe",
    ownerPaymentsHint: "Urupapuro rusange, amafaranga, urutonde rw'ubukode",
    payRentReceiptsHint: "Ishyura ubukode na fagitire",
    dangerZone: "Aho bishobora guteza ikibazo",
    dangerHint: "Sohoka, siba konti",
    settingsSub: "Cunga umwirondoro, ibyo ukunda n'umutekano — konti ya {role}.",
    settingsSections: "Ibyiciro by'igenamiterere",
    howYouAppear: "Uko ugaragara kuri TerraViser.",
    uploading: "Birimo gushyirwaho…",
    changePhoto: "Hindura ifoto",
    changeProfilePhoto: "Hindura ifoto y'umwirondoro",
    locationPlaceholder: "urugero Kigali, Rwanda",
    memberSince: "Uri umunyamuryango kuva",
    accountId: "Nomero ya konti",
    notificationsSub: "Hitamo ibyo TerraViser ikumenyesha. Ibyo uhitemo bibikwa kuri konti yawe.",
    newMessagesHint: "Ubutumwa bushya ku nzu.",
    rentPayments: "Ubwishyu bw'ubukode",
    paymentUpdates: "Amakuru y'ubwishyu",
    ownerPaymentHint: "Gihamya yoherejwe cyangwa ubukode bugomba kwishyurwa.",
    renterPaymentHint: "Gihamya yawe yemejwe cyangwa yanze.",
    repairUpdates: "Amakuru y'isanura",
    repairHint: "Impinduka ku busabe bwawe bw'isanura.",
    maintenanceHint: "Ubusabe bw'isanura bushya cyangwa bwavuguruwe.",
    bookingRequests: "Ubusabe bwo gufata",
    moderationQueue: "Urutonde rw'igenzura",
    bookingRequestsHint: "Umukodesha asaba gufata inzu yawe.",
    moderationHint: "Inzu cyangwa ubwishyu bitegereje isuzuma.",
    languageSub: "Ururimi rukora ako kanya; kubika rubika kuri konti yawe ku bikoresho byose.",
    defaultCurrency: "Ifaranga risanzwe",
    usDollar: "Idolari ry'Amerika",
    rwandanFranc: "Ifaranga ry'u Rwanda",
    currencyHelp: "Ibiciro byerekanwa muri iri faranga aho guhindura bikurikizwa.",
    securitySub: "Hindura ijambo ry'ibanga. Uzakomeza kuba winjiye kuri iki gikoresho.",
    currentPassword: "Ijambo ry'ibanga ririho",
    repeatPassword: "Subiramo ijambo ry'ibanga",
    updating: "Birimo kuvugururwa…",
    signedInAs: "Winjiye nka",
    passwordsDoNotMatch: "Amagambo y'ibanga ntabwo ahura.",
    notAuthenticated: "Ntabwo wemejwe",
    currentPasswordIncorrect: "Ijambo ry'ibanga ririho si ryo.",
    failedUpdatePassword: "Guhindura ijambo ry'ibanga byanze.",
    notificationPrefsSaved: "Ibyo wahisemo ku menyesha byabitswe.",
    ownerPageSaved: "Igenamiterere ry'urupapuro rwa nyir'inzu ryabitswe.",
    renterPaymentsSub: "Ubukode, gihamya y'ubwishyu na fagitire by'inzu yawe.",
    payRentHint: "Reba ibigomba kwishyurwa, ohereza gihamya ubike fagitire ya EBM.",
    currencyChangeHint: "{currency} — yihindure muri Ururimi n'ifaranga.",
    ownerPaymentsSub: "Urupapuro rwawe rusange n'uko amafaranga y'ubukode akurikiranwa.",
    platformFeeNote: "Amafaranga y'urubuga yawe ni {fee}%.",
    publicOwnerPage: "Urupapuro rusange rwa nyir'inzu",
    publicOwnerPageHint: "Abakodesha bashobora gufungura urupapuro rwawe bakabona inzu zawe.",
    pageName: "Izina ry'urupapuro",
    pageAddress: "Aderesi y'urupapuro",
    yourNameSlug: "izina-ryawe",
    moneyRentRollHint: "Emeza gihamya, andika ubwishyu, sangiza fagitire za EBM.",
    platformSub: "Amafaranga n'ibisanzwe by'urubuga, bikurikizwa ku bakodesha n'abanyir'inzu bose.",
    platformSettings: "Igenamiterere ry'urubuga",
    platformSettingsHint: "Amafaranga ya serivisi, ifaranga n'ururimi bisanzwe.",
    paymentReviewsHint: "Suzuma gihamya z'ubukode zitegereje.",
    dangerSub: "Ibikorwa birangiza kwinjira kwawe cyangwa konti yawe.",
    signOutDeviceHint: "Sohoka muri TerraViser kuri iki gikoresho.",
    deleteAccount: "Siba konti",
    deleteAccountHint: "Gusiba konti bikorwa n'ikipe ya TerraViser kugira ngo amasezerano n'ubwishyu bifungwe neza. Twandikire ukoresheje {email}.",
    requestDeletion: "Saba gusibwa",
    deleteAccountSubject: "Siba konti yanjye ya TerraViser",
    propertyLoadError: "Iyi nzu ntishoboye kuzanwa. Ishobora kuba ari iy'ibanga, yarabitswe, cyangwa umurongo wawe wahagaze.",
    writeMessageToOwner: "Andika ubutumwa kuri nyir'inzu.",
    messageSendFailed: "Ubutumwa ntibwabashije koherezwa. Inyandiko yawe ibitswe — ongera ugerageze.",
    chooseMoveInDate: "Hitamo itariki wifuza kwinjirira.",
    chooseStayLength: "Hitamo igihe ushaka kumara.",
    writeShortMessage: "Andika ubutumwa bugufi kuri nyir'inzu.",
    reservationFailed: "Gufata byanze. Ongera ugerageze.",
    propertyNotFound: "Inzu ntibonetse",
    propertyNotFoundSub: "Iyi nzu ishobora kuba yakuweho cyangwa yarabitswe.",
    browseProperties: "Reba inzu",
    loginToBookSub: "Fungura konti cyangwa winjire wohereze ubusabe bwo gufata iyi nzu.",
    ownerReviewSoon: "Nyir'inzu azasuzuma ubusabe bwawe vuba.",
    messageTheOwner: "Andikira nyir'inzu",
    afterReservingNote: "Nyuma yo gufata, ibisobanuro byose by'inzu — harimo telefoni n'aderesi — bitangwa mu kwemeza kwawe no kuri konti yawe.",
    moveInDate: "Itariki wifuza kwinjirira *",
    stayLength: "Ushaka kumara igihe kingana iki? *",
    monthCount: "ukwezi {count}",
    monthsCount: "amezi {count}",
    phoneOptional: "Telefoni (si ngombwa)",
    phonePlaceholder: "urugero +250 7XX XXX XXX",
    messageToOwner: "Ubutumwa kuri nyir'inzu *",
    reserveHelperBoth: "Kugira ngo ufate, ongeraho itariki yo kwinjira n'ubutumwa.",
    reserveHelperDate: "Kugira ngo ufate, ongeraho itariki yo kwinjira.",
    reserveHelperMessage: "Kugira ngo ufate, ongeraho ubutumwa kuri nyir'inzu.",
    signInToMessageOwner: "Injira wohereze ubutumwa kuri nyir'inzu.",
    writeMessagePlaceholder: "Andika ubutumwa…",
    writeMessageHelper: "Andika ubutumwa hejuru kugira ngo wohereze.",
    occupiedNotBookable: "Iyi nzu iratujwe ubu kandi ntishobora gufatwa.",
    backToUnits: "← Subira ku bice by'inzu",
    availableUnits: "Ibice biboneka ({count})",
    getDirections: "Reba inzira",
    directionsHint: "Fungura aderesi nyayo muri porogaramu y'amakarita ukunda kugira ngo ubone inzira.",
    afterBookingNote: "Ku bw'umutekano wawe n'uwa nyir'inzu, itumanaho riguma kuri Terraviser. Aderesi nyayo n'inzira bifunguka kuri konti yawe iyo amasezerano yawe amaze gukora.",
    approxAreaOnly: "Agace hafi gusa",
    exactLocationLockedTitle: "Aderesi nyayo itangwa nyuma y'uko amasezerano yawe akora",
    exactLocationLockedBody: "Kugira ngo turinde ba nyir'inzu kandi buri gufata inzu bikomeze kurindwa na Terraviser, aderesi nyayo, ikimenyetso ku ikarita n'inzira byerekanwa gusa nyir'inzu n'abakodesha bafite amasezerano akora kuri iyi nzu. Andika cyangwa ufate inzu unyuze kuri Terraviser, nyir'inzu azategura gusura kwawe hano.",
    messageViaPlatform: "Andika unyuze kuri Terraviser",
    exactAddress: "Aderesi nyayo",
    directionsNote: "Ibisobanuro by'inzira",
    welcomeName: "Murakaza neza, {name}",
    dueThisMonth: "Ibigomba kwishyurwa uku kwezi",
    noActiveLease: "Nta masezerano akora",
    submitPaymentProof: "Ohereza gihamya y'ubwishyu",
    amount: "Umubare",
    currency: "Ifaranga",
    date: "Itariki",
    status: "Imimerere",
    actions: "Ibikorwa",
    title: "Umutwe",
    description: "Ibisobanuro",
    priority: "Ibyihutirwa",
    low: "Bito",
    medium: "Hagati",
    high: "Byinshi",
    urgent: "Byihutirwa cyane",
    newRequest: "Ubusabe bushya",
    submitRequest: "Ohereza ubusabe",
    noRequestsYet: "Nta busabe birabaho",
    pending: "Bitegereje",
    approved: "Byemejwe",
    rejected: "Byanzwe",
    verified: "Byemejwe",
    paid: "Byishyuwe",
    overdue: "Byatinze",
    balance: "Hasigaye",
    total: "Byose hamwe",
    receipt: "Fagitire",
    download: "Kurura",
    upload: "Shyiraho",
    requiredField: "Iki gice kirakenewe.",
    loadFailedRetry: "Ntibyabashije kuzanwa. Reba umurongo wawe ongera ugerageze.",
    getStartedFree: "{action} — ni ubuntu",
    lookingToRent: "Nshaka inzu yo gukodesha",
    listingHomesForRent: "Nshyira inzu ku isoko ryo gukodesha",
    loginFailed: "Kwinjira byanze. Ongera ugerageze.",
    registrationFailed: "Kwiyandikisha byanze. Ongera ugerageze.",
    resetEmailFailed: "Kohereza imeyili yo guhindura byanze.",
    homeListed: "Inzu {count} yashyizweho — shakisha akarere, cyangwa uyungurure ukurikije igiciro n'ubwoko.",
    homesListed: "Inzu {count} zashyizweho — shakisha akarere, cyangwa uyungurure ukurikije igiciro n'ubwoko.",
    pageNumber: "Urupapuro {count}",
    sharePropertyText: "{title} — Reba iyi nzu kuri TerraViser!",
    onGoogleMaps: "{location} kuri Google Maps",
    unit: "Igice",
    garage: "Garaje",
    commercial: "Ubucuruzi",
    residential: "Aho gutura",
    detachedHouse: "Inzu yihariye",
    moreCount: "+{count} ibindi",
    opListings: "Inzu ziriho",
    opAreasServed: "Ahantu akorera",
    opMemberSince: "Umwe mu banyamuryango kuva {year}",
    opVerified: "Nyir'inzu wemejwe",
    opServices: "Serivisi",
    opAreas: "Ahantu",
    opFeaturedListings: "Inzu",
    opNoListings: "Nta nzu zigaragara ubu.",
    opGridView: "Kureba mu byiciro",
    opListView: "Kureba urutonde",
    opCall: "Hamagara",
    opEmailOwner: "Imeyili",
    opSharePage: "Sangiza uru rupapuro",
    opLinkCopied: "Umurongo wakuweho!",
    opScanQr: "Sikana ufungure uru rupapuro",
    opReviews: "Ibitekerezo",
    opResponse: "Igisubizo",
    opPoweredBy: "Bikoresha TerraViser",
    opPagePrivate: "Uru rupapuro rurihishe",
    opPagePrivateHint: "Nyir'inzu ntarasohora uru rupapuro.",
    opPageNotFound: "Urupapuro ntirubonetse",
    opPageNotFoundHint: "Uru rupapuro rwa nyir'inzu ntirubaho cyangwa ntirurasohoka.",
    opBackHome: "Subira ahabanza",
    opContactOwner: "Vugana na we",
    opCustomize: "Hindura urupapuro rwawe",
    opCustomizeHint: "Rukore uko ubishaka — urugero ruhinduka uko wandika. Nta kigaragara kugeza ubitse urupapuro rufunguye.",
    opHeadline: "Umutwe mugufi",
    opHeadlinePh: "urugero: Inzu nziza i Kigali, zicunzwe neza",
    opBio: "Ibyawe",
    opBioPh: "Bwira abakodesha uwo uri we n'uko ukora…",
    opTheme: "Insanganyamatsiko",
    opLayout: "Imiterere",
    opAccent: "Ibara ry'ingenzi",
    opAccentHint: "Risimbuza ibara ry'insanganyamatsiko ku buto n'ahagaragara.",
    opUseThemeColor: "Koresha ibara ry'insanganyamatsiko",
    opFont: "Imyandikire",
    opButtonStyle: "Inguni z'ubuto",
    opCoverImage: "Ifoto y'inyuma",
    opLogoImage: "Ikirango / ifoto",
    opImageUrlPh: "Shyira umurongo w'ifoto (https://…)",
    opUploadImage: "Ohereza",
    opCommaHint: "Tandukanya n'utubuto.",
    opServicesPh: "Gucunga inzu, Gusana, Kwakira ubukode",
    opAreasPh: "Kacyiru, Kimironko, Gisozi",
    opContactPrivacy: "Kuvugana n'ibanga",
    opContactPrivacyHint: "Nomero yawe n'imeyili bikomeza kuba ibanga kandi ntibigaragara ku rupapuro rwawe rusange. Abakodesha baguvugisha banyuze mu butumwa no gufata inzu kuri Terraviser, kugira ngo buri masezerano arindwe.",
    opPhone: "Nomero ya telefoni",
    opWhatsAppNumber: "Nomero ya WhatsApp",
    opDisplayEmail: "Imeyili igaragara (si ngombwa)",
    opDisplayEmailHint: "Siga ubusa kugira ngo imeyili ya konti yawe igaragare iyo ifunguwe.",
    opShowPhone: "Erekana telefoni (ubuto bwo guhamagara)",
    opShowWhatsApp: "Erekana ubuto bwa WhatsApp",
    opShowEmail: "Erekana ubuto bw'imeyili",
    opShowStats: "Erekana imibare",
    opShowListings: "Erekana inzu",
    opSocialLinks: "Imirongo y'imbuga",
    opPreview: "Urugero ruzima",
    opViewPage: "Reba urupapuro",
    opSlugTaken: "Aderesi y'urupapuro yafashwe. Gerageza indi.",
    opSlugRequired: "Hitamo aderesi y'urupapuro mbere.",
    opThemeViolet: "Ikiyeye",
    opThemeEmerald: "Icyatsi",
    opThemeNavy: "Ubururu bwimbitse",
    opThemeSunset: "Izuba rirenga",
    opThemeMono: "Umukara n'umweru",
    opThemeSand: "Umucanga",
    opLayoutClassic: "Ubusanzwe",
    opLayoutGallery: "Amashusho",
    opLayoutMinimal: "Byoroheje",
    opLayoutBold: "Bikomeye",
    opFontInter: "Inter",
    opFontSerif: "Serif",
    opFontRounded: "Bihindutse",
    opBtnPill: "Izungurutse",
    opBtnRounded: "Bihindutse",
    opBtnSquare: "Kare",
    loadingYourHome: "Inzu yawe irimo kuzanwa…",
    welcomeHome: "Murakaza neza mu rugo, {name}",
    there: "mugenzi",
    leaseGlance: "Amasezerano, ubwishyu n'isanura byawe mu ncamake.",
    paymentHistoryNoLease: "Twabonye amateka y'ubwishyu, ariko nta masezerano akora ahujwe na konti yawe — saba nyir'inzu guhuza amasezerano yawe.",
    noActiveLeaseYet: "Nta masezerano akora ufite.",
    noLeaseHistoryKept: "Amateka y'ubwishyu bwemejwe abitswe. Nyir'inzu nahuza amasezerano, kohereza ubukode no kureba amasezerano bizakora hano.",
    noLeaseAssign: "Nyir'inzu nakuha inzu, amasezerano n'ubukode byawe bizagaragara hano.",
    monthlyRent: "Ubukode bw'ukwezi",
    leaseEnds: "Amasezerano arangira {date}",
    latestPayment: "Ubwishyu buheruka",
    noPaymentsYet: "Nta bwishyu bwoherejwe",
    awaitingVerification: "Bitegereje kwemezwa",
    awaitingVerificationHint: "Ubwishyu nyir'inzu ataremeza",
    openRepairs: "Isanura ririho",
    openRepairsHint: "Ubusabe bw'isanura burimo gukorwa",
    submitRentPayment: "Ohereza ubwishyu bw'ubukode",
    requestRepair: "Saba isanura",
    viewMyLease: "Reba amasezerano yanjye",
    noLeaseHelper: "Kohereza ubukode no kureba amasezerano bizakora amasezerano ahujwe.",
    noLeaseHelperHistory: "Kohereza ubukode no kureba amasezerano bizakora amasezerano ahujwe; amateka yawe aguma agaragara hejuru.",
    latestEbmReceipt: "Fagitire ya EBM iheruka",
    homeSummaryLoadError: "Incamake y'inzu yawe ntishoboye kuzanwa.",
    loadingPortfolio: "Inzu zawe zirimo kuzanwa…",
    helloName: "Muraho, {name}",
    portfolioGlance: "Inzu, ubukode n'isanura byawe mu ncamake.",
    noPropertiesYet: "Nta nzu uragira",
    addFirstProperty: "Ongeraho inzu yawe ya mbere utangire kwakira abakodesha.",
    addAProperty: "Ongeraho inzu",
    occupiedCount: "{count} zatujwe",
    activeContracts: "Amasezerano akora",
    verifiedRentCollected: "Ubukode bwemejwe bwakusanyijwe",
    plusAmount: "Hiyongereyeho {amount}",
    allTimeVerified: "Igihe cyose, ibyemejwe gusa",
    paymentsToVerify: "Ubwishyu bugomba kwemezwa",
    awaitingApproval: "Bitegereje kwemezwa nawe",
    manageProperties: "Cunga inzu",
    verifyPayments: "Emeza ubwishyu",
    portfolioLoadError: "Incamake y'inzu zawe ntishoboye kuzanwa.",
    noData: "Nta makuru.",
    loadingPlatformOverview: "Incamake y'urubuga irimo kuzanwa…",
    systemAdminAccounts: "Konti {count} z'abayobozi ba sisitemu",
    verifiedRentRwf: "Ubukode bwemejwe (RWF)",
    reportsPdfExport: "Raporo no kohereza PDF",
    allProperties: "Inzu zose",
    allUsers: "Abakoresha bose",
    platformLoadError: "Incamake y'urubuga ntishoboye kuzanwa.",
    maintenanceRequestTitle: "Ohereza ubusabe bw'isanura",
    titleRequired: "Umutwe *",
    descriptionRequired: "Ibisobanuro *",
    maintTitlePlaceholder: "urugero Robine yo mu gikoni irameneka",
    maintDescPlaceholder: "Sobanura ikibazo mu buryo burambuye…",
    maintTitleError: "Ha ikibazo umutwe mugufi, urugero “Robine irameneka”.",
    maintDescError: "Sobanura ikibazo n'aho kiri.",
    completeHighlighted: "Uzuza ibice byagaragajwe.",
    submissionFailed: "Kohereza byanze.",
    photosOptional: "Amafoto (si ngombwa)",
    maintenancePhoto: "Ifoto y'isanura",
    removePhoto: "Kuraho ifoto",
    photosSelected: "Amafoto {count} yahiswemo — kanda uhindure",
    takePhotoOrGallery: "Fata ifoto cyangwa uhitemo mu mafoto",
    updatingDots: "Birimo kuvugururwa…",
    submittingDots: "Birimo koherezwa…",
    updateRequest: "Vugurura ubusabe",
    loadingPayments: "Ubwishyu burimo kuzanwa…",
    noActiveContract: "Nta masezerano akora ahari",
    nothingSubmittedYet: "Nta cyoherejwe",
    balanceThisMonth: "Hasigaye uku kwezi",
    dueBy: "Kwishyura bitarenze {date}",
    dueByPending: "Kwishyura bitarenze {date} · gihamya ya {amount} itegereje",
    submitProofOfPayment: "Ohereza gihamya y'ubwishyu",
    monthPayingFor: "Ukwezi wishyurira *",
    amountPaid: "Umubare wishyuwe *",
    notesOptional: "Ibisobanuro (si ngombwa)",
    notesPlaceholder: "Nomero y'kohereza, banki, n'ibindi",
    proofOfPaymentRequired: "Gihamya y'ubwishyu *",
    proofHelp: "Ifoto cyangwa PDF ya fagitire ya MoMo, banki cyangwa amafaranga. Kuri telefoni, fata ifoto cyangwa uhitemo mu mafoto.",
    selectedFile: " Byahiswemo: {name}",
    submitPayment: "Ohereza ubwishyu",
    noPaymentsYetTitle: "Nta bwishyu birabaho",
    submitFirstProof: "Ohereza gihamya yawe ya mbere y'ubukode hejuru.",
    paymentHistory: "Amateka y'ubwishyu",
    month: "Ukwezi",
    receipts: "Fagitire",
    proofPending: "Gihamya itegereje",
    reasonLabel: "Impamvu: {reason}",
    proof: "Gihamya",
    ebmReceipt: "Fagitire ya EBM",
    noLeaseToPay: "Nta masezerano akora abonetse, nta nyir'inzu wo kwishyura urabaho.",
    failedSubmitPayment: "Kohereza ubwishyu byanze.",
    paymentsLoadError: "Ubwishyu bwawe ntibwashoboye kuzanwa.",
    enterAmountPaid: "Andika umubare wishyuye.",
    attachProof: "Shyiraho gihamya y'ubwishyu (ifoto, fagitire cyangwa inyemezabwishyu).",
    paymentSubmitted: "Ubwishyu bwoherejwe. Nyir'inzu azabwemeza.",
    propertyPortfolio: "Inzu zawe zose",
    portfolioEmpty: "Nta nzu urashyiraho",
    viewFinancials: "Reba imari",
    loadingRentRoll: "Urutonde rw'ubukode rurimo kuzanwa…",
    expectedThisMonth: "Ibyitezwe uku kwezi",
    proofsToVerify: "Gihamya zigomba kwemezwa",
    proofVerificationQueue: "Urutonde rwo kwemeza gihamya",
    verifyPaymentProofs: "Emeza gihamya z'ubwishyu",
    filterByStatus: "Yungurura ukurikije imimerere",
    noRentRollRows: "Nta murongo w'ubukode",
    recordPayment: "Andika ubwishyu",
    ebmReceiptsMissing: "Fagitire za EBM zibura",
    loadingLeases: "Amasezerano arimo kuzanwa…",
    noLeasesCategory: "Nta masezerano muri iki cyiciro",
    loadingMaintenance: "Isanura ririmo kuzanwa…",
    urgentRepairs: "Isanura ryihutirwa",
    inProgress: "Birimo gukorwa",
    resolved: "Byakozwe",
    noMaintenanceRequests: "Nta busabe bw'isanura",
    loadingYourLease: "Amasezerano yawe arimo kuzanwa…",
    leaseAgreement: "Amasezerano yo gukodesha",
    securityDeposit: "Ingwate",
    startDate: "Itariki yo gutangira",
    endDate: "Itariki yo kurangiza",
    loadingRequests: "Ubusabe burimo kuzanwa…",
    noMaintenanceYet: "Nta busabe bw'isanura birabaho",
    loadingModeration: "Urutonde rw'igenzura rurimo kuzanwa…",
    queueClear: "Urutonde rurimo ubusa",
    listingsAwaitingVerification: "Inzu zitegereje kwemezwa",
    loadingPaymentReviews: "Isuzuma ry'ubwishyu ririmo kuzanwa…",
    nothingToReview: "Nta cyo gusuzuma",
    paymentsAwaitingVerification: "Ubwishyu butegereje kwemezwa",
    loadingCompliance: "Kubahiriza amategeko birimo kuzanwa…",
    ebmCompliance: "Kubahiriza EBM",
    missingEbmReceipts: "Fagitire za EBM zibura",
    fullyCompliant: "Byubahirijwe byose",
    verifiedMissingEbm: "Ubwishyu bwemejwe budafite fagitire ya EBM",
    checkingFirestore: "Firestore irimo gusuzumwa…",
    yourConnection: "Umurongo wawe",
    fileStorage: "Ububiko bw'amafayili (R2)",
    loadingPlatformSettings: "Igenamiterere ry'urubuga ririmo kuzanwa…",
    loadingUsers: "Abakoresha barimo kuzanwa…",
    noUsersGroup: "Nta bakoresha muri iri tsinda",
    searchPropertiesPlaceholder: "Shakisha inzu ukurikije izina cyangwa aho iherereye…",
    invSub: "Inzu, ibice, uko byuzuye n'uko ubukode buhagaze ahantu hamwe.",
    invAddProperty: "Ongeraho inzu",
    invAddUnit: "Ongeraho igice",
    invUnits: "Ibice",
    invOccupancy: "Uko byuzuye",
    invVacant: "Birimo ubusa",
    invVacancy: "Ubwanya butagira umukode",
    invPropertiesStat: "Inzu",
    invRentPotential: "Ubukode bw'ukwezi bushoboka",
    invSearchPh: "Shakisha inzu, igice, agace cyangwa umukode…",
    invAllStatuses: "Imimerere yose",
    invAllOccupancy: "Uko byuzuye kwose",
    invPartial: "Byuzuye igice",
    invFull: "Byuzuye byose",
    invNoUnits: "Nta bice birahari",
    invTableView: "Imbonerahamwe",
    invCardsView: "Amakarita",
    invPropertyCol: "Inzu",
    invRentCol: "Ubukode / ukwezi",
    invLeaseCol: "Amasezerano n'ubukode",
    invActionsCol: "Ibikorwa",
    invManageUnits: "Cunga ibice",
    invEditProperty: "Hindura inzu",
    invArchiveProperty: "Bika inzu mu bubiko",
    invRestoreProperty: "Subiza inzu",
    invViewPublic: "Reba urupapuro rusange",
    invFinance: "Amafaranga n'ubukode",
    invNoResults: "Nta nzu ihuye n'ibyo washakishije cyangwa amafirita.",
    invClearSearch: "Siba ubushakashatsi n'amafirita",
    invShowing: "Hagaragara {shown} kuri {total}",
    invSelected: "{count} byahiswemo",
    invBulkArchive: "Bika ibyahiswemo",
    invExportCsv: "Ohereza CSV",
    invClearSelection: "Siba ibyahiswemo",
    invSelectProperty: "Hitamo {name}",
    invSelectAll: "Hitamo byose bigaragara",
    invArchiveConfirm: "Ubike {name} n'ibice byayo, amasezerano n'ubwishyu? Ushobora kuyisubiza nyuma.",
    invBulkArchiveConfirm: "Ubike inzu {count} zahiswemo n'inyandiko zijyanye nazo?",
    invArchivedToast: "Inzu yabikiwe",
    invRestoredToast: "Inzu yasubijwe",
    invArchiveFailed: "Kubika byanze. Ongera ugerageze.",
    invLoadError: "Ibintu byawe ntibyabashije gupakirwa.",
    invUnitsLoadWarn: "Ibice bimwe ntibyapakiwe; imibare ishobora kutuzura.",
    invEmptySub: "Ongeraho inzu yawe ya mbere, hanyuma ibice byayo kugira ngo ukurikirane uko byuzuye, amasezerano n'ubukode.",
    invUnitCount: "Ibice {occupied} kuri {total} byuzuye",
    invNoLease: "Nta masezerano akora",
    invLeaseActive: "Amasezerano arakora",
    invLeaseNotice: "Amasezerano ari mu gihe cyo kuva",
    invRentPaid: "Ubukode bw'uku kwezi bwishyuwe",
    invRentOverdue: "Ubukode bwatindijwe",
    invRentPending: "Icyemezo cy'ubwishyu cyo kugenzura",
    invRentDue: "Ubukode bw'uku kwezi bugomba kwishyurwa",
    invReserved: "Byabitswe",
    invDraft: "Ibyateguwe",
    invMaintenanceHold: "Biri mu isanwa",
    invVacating: "Bava mu nzu",
    invEditUnit: "Hindura igice",
    invArchiveUnit: "Bika igice",
    invUnitArchived: "Igice cyabikiwe",
    invAddFirstUnit: "Ongeraho igice cyawe cya mbere",
    invUnitsOf: "Ibice byo muri {name}",
    invSortNewest: "Ibya vuba mbere",
    invSortName: "Izina A–Z",
    invSortRent: "Ubukode buhanitse mbere",
    invSortVacancy: "Ibirimo ubusa byinshi mbere",
    invPublic: "Rusange",
    invPrivate: "Si rusange",
    invSortBy: "Shyira ku murongo ukurikije",
    invStatusFilter: "Ifirita y'imiterere",
    invOccupancyFilter: "Ifirita y'uko byuzuye",
    invViewMode: "Uburyo bwo kureba",
    pgPricing: "Ibiciro",
    pgHelp: "Ubufasha",
    pgAboutTitle: "Gukodesha mu Rwanda, bisobanutse kandi bicungwa",
    pgAboutSub: "TerraViser ifasha abakode kubona inzu, apartama cyangwa villa, ikanafasha ba nyir'inzu gucunga ibice, amasezerano, ubwishyu bw'ubukode n'isanwa ahantu hamwe.",
    pgAboutWhat: "Icyo TerraViser ikora",
    pgAboutFind: "Shaka inzu",
    pgAboutFindText: "Reba inzu ziri ku mugaragaro, ugereranye ubukode n'aho ziherereye, hanyuma wandikire nyir'inzu cyangwa ubike.",
    pgAboutManage: "Cunga ubukode",
    pgAboutManageText: "Ba nyir'inzu bakurikirana inzu n'ibice, uko byuzuye, amasezerano, icyemezo cy'ubwishyu n'ibisabwa byo gusanwa kuri dashboard imwe.",
    pgAboutTrust: "Bika inyandiko",
    pgAboutTrustText: "Ubutumwa, amasezerano, icyemezo cy'ubwishyu na resi biguma bifitanye isano n'ubukode, kugira ngo impande zombi zibigenzure.",
    pgAboutCta: "Tangira ushakisha inzu cyangwa ushyireho inzu yawe.",
    pgWorkTitle: "Kora na TerraViser",
    pgWorkSub: "Turi itsinda rito ryo mu Rwanda ryubaka ibikoresho by'ubukode ku bakode na ba nyir'inzu. Nta mirimo ifunguye ubu — twiyerekane tuzabika ubutumwa bwawe ku mwanya utaha.",
    pgWorkRoles: "Imirimo dukeneye",
    pgWorkRoleEng: "Ubwubatsi bwa tekinoloji",
    pgWorkRoleEngText: "Ibikorwa bya web na telefoni: inzu zigaragara, ibikoresho bya ba nyir'inzu, icyemezo cy'ubwishyu n'ubutumwa.",
    pgWorkRoleOps: "Ibikorwa by'inzu",
    pgWorkRoleOpsText: "Ubwiza bw'inzu zigaragara, kwakira ba nyir'inzu no kugenzura ko inzu zihuye n'ibisobanuro.",
    pgWorkRoleSupport: "Gufasha abakiriya",
    pgWorkRoleSupportText: "Gufasha abakode na ba nyir'inzu mu Cyongereza, Igifaransa n'Ikinyarwanda, no guhindura ibibazo bisubiramo mu isanwa ry'igicuruzwa.",
    pgWorkCulture: "Uko dukora",
    pgWorkCulture1: "Itsinda rito, ibitekerezo bitaziguye, ibyemezo byegereye umukiriya.",
    pgWorkCulture2: "Ohereza, genzura ku bakoresha nyabo, hanyuma unonosore — nta tangazo mbere y'icyemezo.",
    pgWorkCulture3: "Rwanda mbere: ibiciro, indimi n'uburyo bwo kwishyura bijyanye n'uko abantu hano bakodesha.",
    pgWorkApply: "Saba akazi ukoresheje imeyili",
    pgWorkApplyText: "Ohereza CV yawe n'ubutumwa bugufi ku murimo ushaka n'icyo wubatse cyangwa wacungiye.",
    pgPartnerTitle: "Fatanya na TerraViser",
    pgPartnerSub: "Zana inzu, inyubako cyangwa serivisi ku bakode na ba nyir'inzu basanzwe bacunga ubukode bwabo hano. Tubwire icyo utanga; twemeranya amategeko mu nyandiko mbere y'ikiguzi cyangwa isezerano iryo ari ryo ryose.",
    pgPartnerAgents: "Abahuza",
    pgPartnerAgentsText: "Shyiraho kandi ucunge inzu z'abakiriya bawe, ubike ibibazo n'ububiko ahantu hamwe.",
    pgPartnerOwners: "Ba nyir'inzu n'abacunga inzu",
    pgPartnerOwnersText: "Cunga ibice, uko byuzuye, amasezerano, icyemezo cy'ubwishyu n'isanwa kuri dashboard ya nyir'inzu, ufite n'urupapuro rusange.",
    pgPartnerDevs: "Abubaka inzu",
    pgPartnerDevsText: "Shyira inyubako cyangwa umudugudu ku murongo igice ku kindi, kugira ngo inzu zirimo ubusa ziboneke kandi zibikwe.",
    pgPartnerBanks: "Amabanki na serivisi",
    pgPartnerBanksText: "Inguzanyo, ubwishingizi, isanwa na serivisi abakode na ba nyir'inzu basaba binjira mu nzu.",
    pgPartnerBenefits: "Icyo ubona",
    pgPartnerBenefit1: "Inzu igaragara cyangwa urupapuro rwa nyir'inzu abakode bashobora kubona no gusangiza abandi.",
    pgPartnerBenefit2: "Ahantu hamwe h'ubutumwa, ububiko, amasezerano n'icyemezo cy'ubwishyu.",
    pgPartnerBenefit3: "Amategeko yemeranyijwe mu nyandiko mbere — nta komisiyo cyangwa ikiguzi gitunguranye.",
    pgPartnerProcess: "Uko bitangira",
    pgPartnerStep1: "Tubwire uwo uri we n'icyo ushaka gushyiraho cyangwa gutanga.",
    pgPartnerStep2: "Tuzasubiza twerekana uko bihuye, amategeko n'ikiguzi cyose mu nyandiko.",
    pgPartnerStep3: "Wemera, dushyiraho inzu zawe cyangwa urupapuro rwawe, utangire kwakira ibibazo.",
    pgPartnerForm: "Ibisabwa by'ubufatanye",
    pgPartnerName: "Izina ryawe",
    pgPartnerType: "Ubwoko bw'umufatanyabikorwa",
    pgPartnerMsg: "Ni iki ushaka gushyiraho cyangwa gutanga?",
    pgPartnerSend: "Ohereza icyifuzo",
    pgPartnerMailNote: "Ibi bifungura porogaramu yawe y'imeyili ijya ku bubiko bwacu bw'ubufatanye.",
    pgPricingTitle: "Ibiciro byoroshye, byemeranyijwe mbere yo kwishyura",
    pgPricingSub: "Kureba no gufungura konti ni ubuntu. Niba ikiguzi cyigeze gikoreshwa ku bukode bwawe, kigaragazwa kandi kikemeranywa mu nyandiko mbere — ntikizongerwaho nyuma.",
    pgPriceRenter: "Abakode",
    pgPriceRenterText: "Shakisha inzu, wandikire ba nyir'inzu kandi ubike. Ubukode n'ingwate byemeranywa na nyir'inzu mu masezerano yawe.",
    pgPriceOwner: "Ba nyir'inzu",
    pgPriceOwnerText: "Shyiraho inzu n'ibice ukoreshe dashboard ya nyir'inzu. Ikiguzi cyose cya platform kuri konti yawe kigaragazwa muri Settings mbere yo gukoreshwa.",
    pgPricePartner: "Abafatanyabikorwa",
    pgPricePartnerText: "Ubufatanye bw'abahuza, abubaka inzu na serivisi bugena igiciro hakurikijwe buri kibazo kandi bukemeranywa mu nyandiko mbere yo gutangira.",
    pgPriceFree: "Ubuntu gutangira",
    pgPriceAsk: "Baza ibiciro",
    pgHelpTitle: "Ubufasha n'aho watwandikira",
    pgHelpSub: "Ibisubizo ku bakode na ba nyir'inzu. Uracyafite ikibazo? Twandikire cyangwa uduhamagare ushyiremo inzu cyangwa imeyili ya konti bireba.",
    pgHelpQ1: "Nabika nte inzu?",
    pgHelpA1: "Fungura inzu igaragara, hitamo itariki yo kwinjira n'igihe uzamaramo, wohereze ububiko. Nyir'inzu yemeza mu butumwa mbere y'amasezerano cyangwa ubwishyu ubwo ari bwo bwose.",
    pgHelpQ2: "Nashyiraho nte inzu yanjye?",
    pgHelpA2: "Fungura konti ya nyir'inzu, ongeraho inzu n'ibice byayo mu bubiko bwa dashboard, ongeraho amafoto n'ubukode, hanyuma uyishyire ku mugaragaro.",
    pgHelpQ3: "Ubukode bwishyurwa kandi bukemezwa bute?",
    pgHelpA3: "Abakode bohereza icyemezo cy'ubwishyu muri porogaramu; ba nyir'inzu bakigenzura mu gitabo cy'ubukode kandi resi ya EBM ishobora guhuzwa n'inyandiko.",
    pgHelpQ4: "Nibagiwe ijambo ry'ibanga.",
    pgHelpA4: "Koresha ihuza ryo kwibagirwa ijambo ry'ibanga ku rupapuro rwo kwinjira; imeyili yo guhindura yoherezwa kuri aderesi ya konti yawe.",
    pgHelpQ5: "Inzu igaragara isa n'itari yo cyangwa itekanye.",
    pgHelpA5: "Nt wishyure hanze y'amasezerano yemejwe. Tubimenyeshe ukoresheje imeyili ushyiremo ihuza ry'inzu tuzabigenzura.",
    pgContactUs: "Twandikire",
    pgEmailUs: "Twandikire imeyili",
    pgCallUs: "Duhamagare",
  },
};


export type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

export function translate(language: Language, key: TranslationKey, vars?: Record<string, string | number>): string {
  const raw = translations[language]?.[key] ?? translations.en[key] ?? '';
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) =>
    vars[name] === undefined ? '' : String(vars[name]));
}

export function formatDateFor(language: Language, value: string | number | Date, options?: Intl.DateTimeFormatOptions): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALES[language], options ?? { year: 'numeric', month: 'short', day: 'numeric' }).format(d);
}

export function formatNumberFor(language: Language, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(LOCALES[language], options).format(value);
}

export function formatCurrencyFor(language: Language, amount: number, currency: Currency = 'USD'): string {
  // RWF has no minor unit in practice; USD keeps cents only when present.
  return new Intl.NumberFormat(LOCALES[language], {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === 'RWF' ? 0 : 2,
  }).format(amount);
}

interface LangContextValue {
  language: Language;
  locale: string;
  setLanguage: (l: Language) => void;
  t: Translate;
  formatDate: (value: string | number | Date, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (amount: number, currency?: Currency) => string;
}

const LangContext = createContext<LangContextValue>({
  language: 'en',
  locale: LOCALES.en,
  setLanguage: () => {},
  t: (key, vars) => translate('en', key, vars),
  formatDate: (v, o) => formatDateFor('en', v, o),
  formatNumber: (v, o) => formatNumberFor('en', v, o),
  formatCurrency: (v, c) => formatCurrencyFor('en', v, c),
});

const STORAGE_KEY = 'hive_lang';

function initialLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch { /* private mode: fall through to browser language */ }
  const nav = typeof navigator !== 'undefined' ? navigator.language?.toLowerCase() : '';
  if (nav.startsWith('fr')) return 'fr';
  if (nav.startsWith('rw')) return 'rw';
  return 'en';
}

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLang] = useState<Language>(initialLanguage);

  const setLanguage = useCallback((l: Language) => {
    if (!isLanguage(l)) return;
    setLang(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* non-fatal */ }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = 'ltr';
  }, [language]);

  const value = useMemo<LangContextValue>(() => ({
    language,
    locale: LOCALES[language],
    setLanguage,
    t: (key, vars) => translate(language, key, vars),
    formatDate: (v, o) => formatDateFor(language, v, o),
    formatNumber: (v, o) => formatNumberFor(language, v, o),
    formatCurrency: (v, c) => formatCurrencyFor(language, v, c),
  }), [language, setLanguage]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
};

export const useLang = () => useContext(LangContext);
