import type { Locale } from "./config";

// The emails' own words, kept out of the page dictionaries so they don't
// travel to the browser. The results numbers (stats, "none of these") come
// from the page dictionary's `results` section.

const en = {
  buttonNotWorking: "Button not working? Paste this link into your browser:",
  unsubscribe: "Unsubscribe",
  closing: {
    subject: "Results: {title}",
    closedOn: "Voting has closed on “{title}”.",
    closed: "Closed",
    nobodyVoted: "Nobody voted before it closed.",
    tie: "It’s a tie at the top.",
    picked: "The group picked {title}.",
    winner: "winner",
    addToCalendar: "Add to calendar",
    seeLive: "See the live results",
    deleted: "This address was given to get these results once on Pickly, and has now been deleted.",
    footer:
      "This address ({email}) was given to get these results once on Pickly, and has now been deleted; the poll and its results stay available at the link above.",
    never: "Never get Pickly poll emails again",
  },
  invite: {
    footer:
      "{from} added your address to this poll on Pickly. We only use it for this poll and delete it when voting closes. Reply to this email to reach {from}.",
    unsubscribeText: "Unsubscribe from Pickly poll emails",
    voteNow: "Vote now",
    inviteSubject: "Vote: {title}",
    inviteIntro: "{from} wants your vote. It takes a few seconds, and you don’t need an account.",
    inviteText: "{from} invited you to vote on “{title}” on Pickly. It takes a few seconds, and you don’t need an account.",
    nudgeSubject: "Reminder: vote on {title}",
    nudgeIntro: "{from} is still waiting on your vote. If you’ve already voted, you can ignore this.",
    nudgeText: "{from} is still waiting on your vote on “{title}”. If you’ve already voted, you can ignore this.",
  },
  verification: {
    subject: "Confirm your Pickly account",
    text: "Confirm your email to finish creating your Pickly account:",
    heading: "Confirm your email",
    intro: "One click and your Pickly account is ready.",
    action: "Confirm my email",
    footer: "The link works for an hour. If you didn’t sign up for Pickly, ignore this email.",
  },
  reset: {
    subject: "Reset your Pickly password",
    text: "Choose a new password for your Pickly account:",
    heading: "Reset your password",
    intro: "Choose a new password for your Pickly account.",
    action: "Set a new password",
    footer: "The link works for an hour. If you didn’t ask for this, ignore this email; your password stays the same.",
  },
  resultsConfirm: {
    subject: "Confirm to get poll results",
    intro: "Someone asked Pickly to send the results of the poll “{title}” to this address when voting closes.",
    text: "Confirm to get them:",
    heading: "Get the results?",
    action: "Yes, email me the results",
    footer:
      "If that wasn’t you, ignore this email: without a click, nothing more is sent. Once confirmed, Pickly remembers the address for later polls; remove it any time at usepickly.com/forget-email.",
    never: "Never get Pickly poll emails",
  },
  forget: {
    subject: "Remove your address from Pickly",
    intro: "Someone asked to remove this address from Pickly’s confirmed results addresses.",
    text: "Remove it:",
    heading: "Remove your address?",
    action: "Remove my address",
    footer: "If that wasn’t you, ignore this email: nothing changes without a click.",
  },
};

export type EmailWords = typeof en;

const nl: EmailWords = {
  buttonNotWorking: "Werkt de knop niet? Plak deze link in je browser:",
  unsubscribe: "Uitschrijven",
  closing: {
    subject: "Resultaten: {title}",
    closedOn: "Het stemmen over “{title}” is gesloten.",
    closed: "Gesloten",
    nobodyVoted: "Niemand stemde voor de poll sloot.",
    tie: "Gelijkspel aan de top.",
    picked: "De groep koos {title}.",
    winner: "winnaar",
    addToCalendar: "Aan agenda toevoegen",
    seeLive: "Bekijk de live resultaten",
    deleted: "Dit adres werd opgegeven om deze resultaten één keer te krijgen via Pickly, en is nu gewist.",
    footer:
      "Dit adres ({email}) werd opgegeven om deze resultaten één keer te krijgen via Pickly, en is nu gewist; de poll en de resultaten blijven beschikbaar via de link hierboven.",
    never: "Nooit meer e-mails over Pickly-polls",
  },
  invite: {
    footer:
      "{from} heeft je adres aan deze poll op Pickly toegevoegd. We gebruiken het alleen voor deze poll en wissen het als het stemmen sluit. Beantwoord deze e-mail om {from} te bereiken.",
    unsubscribeText: "Uitschrijven voor e-mails over Pickly-polls",
    voteNow: "Nu stemmen",
    inviteSubject: "Stem: {title}",
    inviteIntro: "{from} wil graag je stem. Het duurt een paar seconden, en je hebt geen account nodig.",
    inviteText: "{from} nodigt je uit om te stemmen over “{title}” op Pickly. Het duurt een paar seconden, en je hebt geen account nodig.",
    nudgeSubject: "Herinnering: stem over {title}",
    nudgeIntro: "{from} wacht nog op je stem. Heb je al gestemd? Dan kun je dit negeren.",
    nudgeText: "{from} wacht nog op je stem over “{title}”. Heb je al gestemd? Dan kun je dit negeren.",
  },
  verification: {
    subject: "Bevestig je Pickly-account",
    text: "Bevestig je e-mailadres om je Pickly-account af te werken:",
    heading: "Bevestig je e-mailadres",
    intro: "Eén klik en je Pickly-account is klaar.",
    action: "Mijn e-mailadres bevestigen",
    footer: "De link werkt een uur. Heb je je niet aangemeld bij Pickly? Negeer dan deze e-mail.",
  },
  reset: {
    subject: "Stel je Pickly-wachtwoord opnieuw in",
    text: "Kies een nieuw wachtwoord voor je Pickly-account:",
    heading: "Stel je wachtwoord opnieuw in",
    intro: "Kies een nieuw wachtwoord voor je Pickly-account.",
    action: "Nieuw wachtwoord instellen",
    footer: "De link werkt een uur. Heb je hier niet om gevraagd? Negeer dan deze e-mail; je wachtwoord blijft hetzelfde.",
  },
  resultsConfirm: {
    subject: "Bevestig om de resultaten te krijgen",
    intro: "Iemand vroeg Pickly om de resultaten van de poll “{title}” naar dit adres te sturen als het stemmen sluit.",
    text: "Bevestig om ze te krijgen:",
    heading: "De resultaten ontvangen?",
    action: "Ja, mail me de resultaten",
    footer:
      "Was jij dat niet? Negeer dan deze e-mail: zonder klik sturen we niets meer. Na bevestiging onthoudt Pickly het adres voor latere polls; je kunt het altijd wissen op usepickly.com/forget-email.",
    never: "Nooit e-mails over Pickly-polls",
  },
  forget: {
    subject: "Je adres wissen bij Pickly",
    intro: "Iemand vroeg om dit adres te wissen uit de bevestigde resultaatadressen van Pickly.",
    text: "Wis het:",
    heading: "Je adres wissen?",
    action: "Mijn adres wissen",
    footer: "Was jij dat niet? Negeer dan deze e-mail: zonder klik verandert er niets.",
  },
};

const fr: EmailWords = {
  buttonNotWorking: "Le bouton ne fonctionne pas ? Collez ce lien dans votre navigateur :",
  unsubscribe: "Se désabonner",
  closing: {
    subject: "Résultats : {title}",
    closedOn: "Le vote sur « {title} » est clôturé.",
    closed: "Clôturé",
    nobodyVoted: "Personne n’a voté avant la clôture.",
    tie: "Égalité en tête.",
    picked: "Le groupe a choisi {title}.",
    winner: "gagnant",
    addToCalendar: "Ajouter à l’agenda",
    seeLive: "Voir les résultats en direct",
    deleted: "Cette adresse a été donnée pour recevoir ces résultats une fois via Pickly, et vient d’être effacée.",
    footer:
      "Cette adresse ({email}) a été donnée pour recevoir ces résultats une fois via Pickly, et vient d’être effacée ; le sondage et ses résultats restent accessibles via le lien ci-dessus.",
    never: "Ne plus jamais recevoir d’e-mails de sondages Pickly",
  },
  invite: {
    footer:
      "{from} a ajouté votre adresse à ce sondage sur Pickly. Nous l’utilisons uniquement pour ce sondage et l’effaçons à la clôture du vote. Répondez à cet e-mail pour joindre {from}.",
    unsubscribeText: "Se désabonner des e-mails de sondages Pickly",
    voteNow: "Voter",
    inviteSubject: "Votez : {title}",
    inviteIntro: "{from} aimerait avoir votre avis. Cela prend quelques secondes, et vous n’avez pas besoin de compte.",
    inviteText: "{from} vous invite à voter sur « {title} » sur Pickly. Cela prend quelques secondes, et vous n’avez pas besoin de compte.",
    nudgeSubject: "Rappel : votez sur {title}",
    nudgeIntro: "{from} attend toujours votre vote. Si vous avez déjà voté, ignorez ce message.",
    nudgeText: "{from} attend toujours votre vote sur « {title} ». Si vous avez déjà voté, ignorez ce message.",
  },
  verification: {
    subject: "Confirmez votre compte Pickly",
    text: "Confirmez votre e-mail pour finaliser la création de votre compte Pickly :",
    heading: "Confirmez votre e-mail",
    intro: "Un clic et votre compte Pickly est prêt.",
    action: "Confirmer mon e-mail",
    footer: "Le lien est valable une heure. Si vous ne vous êtes pas inscrit sur Pickly, ignorez cet e-mail.",
  },
  reset: {
    subject: "Réinitialisez votre mot de passe Pickly",
    text: "Choisissez un nouveau mot de passe pour votre compte Pickly :",
    heading: "Réinitialisez votre mot de passe",
    intro: "Choisissez un nouveau mot de passe pour votre compte Pickly.",
    action: "Définir un nouveau mot de passe",
    footer: "Le lien est valable une heure. Si vous n’avez rien demandé, ignorez cet e-mail ; votre mot de passe ne change pas.",
  },
  resultsConfirm: {
    subject: "Confirmez pour recevoir les résultats",
    intro: "Quelqu’un a demandé à Pickly d’envoyer les résultats du sondage « {title} » à cette adresse à la clôture du vote.",
    text: "Confirmez pour les recevoir :",
    heading: "Recevoir les résultats ?",
    action: "Oui, envoyez-moi les résultats",
    footer:
      "Si ce n’était pas vous, ignorez cet e-mail : sans clic, rien d’autre n’est envoyé. Une fois confirmée, Pickly retient l’adresse pour les sondages suivants ; vous pouvez l’effacer à tout moment sur usepickly.com/forget-email.",
    never: "Ne jamais recevoir d’e-mails de sondages Pickly",
  },
  forget: {
    subject: "Effacer votre adresse de Pickly",
    intro: "Quelqu’un a demandé à effacer cette adresse des adresses de résultats confirmées de Pickly.",
    text: "Effacez-la :",
    heading: "Effacer votre adresse ?",
    action: "Effacer mon adresse",
    footer: "Si ce n’était pas vous, ignorez cet e-mail : rien ne change sans clic.",
  },
};

const WORDS: Record<Locale, EmailWords> = { en, nl, fr };

export function emailWords(locale: Locale): EmailWords {
  return WORDS[locale];
}
