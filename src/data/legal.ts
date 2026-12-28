import { SITE } from "./site";

/**
 * Terms and privacy. DRAFTS: they describe what this website really does, but a lawyer of the client has to check them before launch.
 * When the code changes (visitor statistics, a new form, another weather service), change these texts too.
 */
export type Chapter = { id: string; title: string; text: string[]; list?: string[] };
export type LegalPage = { title: string; lead: string; chapters: Chapter[] };

const WHO = SITE.company ? `${SITE.company} is responsible for this website.` : `${SITE.name} is responsible for this website.`;

export const TERMS: LegalPage = {
  title: "Terms and conditions",
  lead: "What this website is, and what you can expect from it.",
  chapters: [
    { id: "website", title: "About this website", text: [`${WHO} It presents the ${SITE.name} tower and its homes at ${SITE.place}.`, "When you use the website, you accept these terms. If you do not agree with them, please do not use it."] },
    { id: "pictures", title: "Pictures and the 3D homes", text: ["All pictures, films and 3D rooms on this website are computer images. They show how the tower, the homes, the park and the views are planned.", "Materials, furniture, plants, colours, light and views can be different in the finished building. Furniture and cars are shown as examples and are not part of a home unless a contract says so."] },
    { id: "sizes", title: "Sizes and plans", text: ["Sizes are rounded, and plans are simplified. The sizes that count are the ones in the contract and in its plans."] },
    { id: "offer", title: "No offer", text: ["Nothing on this website is an offer to sell or a promise that a home is free. We tell you prices and free floors when you ask for them.", "A purchase is agreed only in a written contract, in the form that Swiss law asks for."] },
    { id: "requests", title: "Your requests", text: ["You can ask for a price, a visit or an answer without any cost and without any duty to buy. Please give us your own and correct details, so that we can reach you."] },
    { id: "rights", title: "Pictures, texts and models", text: ["The texts, pictures, films, 3D models and the design of this website are protected. You may look at them and share links to our pages. For any other use, please ask us first."] },
    { id: "weather", title: "Weather and light", text: ["The homepage shows the weather and the time of day of a place near you. These data come from other services and can be late or wrong. They are there for the mood, not for planning."] },
    { id: "liability", title: "Our responsibility", text: ["We keep this website with care, but we cannot promise that it is always online and free of mistakes. As far as the law allows, we are not responsible for damage that comes from using it.", "Links to other websites lead to pages we do not control."] },
    { id: "law", title: "Law", text: ["Swiss law applies to these terms. We can change them when the website changes. The date above shows the version you are reading."] },
  ],
};

export const PRIVACY: LegalPage = {
  title: "Privacy policy",
  lead: "We ask for little, and we say what happens with it.",
  chapters: [
    { id: "who", title: "Who is responsible", text: [`${WHO} For any question about your data, please write to us with the form on the contact page.`] },
    { id: "form", title: "When you write to us", text: ["Our forms ask for:"], list: ["your name and your email address", "your country and your city, so that we know from where you write and when we can reach you", "your phone number, if you want to give it", "the home you like, and your message"] },
    { id: "use", title: "What we do with it", text: ["We use these details to answer you, and to plan a visit if you ask for one, and for nothing else. We do not sell them and do not send advertising.", "The website itself does not store your message. It passes it on to the service that brings it to our inbox. We delete it when it is no longer needed for your request, unless the law asks us to keep it."] },
    { id: "place", title: "Your place and the weather", text: ["The homepage shows the weather of your area. For this it uses the approximate city of your internet connection or the time zone of your device.", "Only when you choose to share your exact place does your browser ask for it, and you can say no. We round it to about one kilometre, use it to ask the weather service and do not store it."] },
    { id: "services", title: "Services that help us", text: ["Some companies work for this website and receive only what they need:"], list: ["the company that hosts the website. Like every host, it can see your internet address and which pages you open", "the weather service, Open-Meteo or OpenWeather. It receives a rounded position, never your name", "the service that delivers the forms to us"] },
    { id: "cookies", title: "Cookies", text: ["This website sets no cookies, keeps nothing in your browser and does not count or follow its visitors. That is why there is no cookie message."] },
    { id: "safe", title: "How it is protected", text: ["The connection to this website is encrypted. Your message travels over it and is not kept on the website."] },
    { id: "rights", title: "Your rights", text: ["You can ask us which data we have about you, and ask us to correct or delete them. You can also take back your consent at any time.", "If you think we do something wrong, you can write to the data protection authority: in Switzerland the FDPIC, in the European Union the authority of your country."] },
    { id: "changes", title: "Changes", text: ["When the website changes, this text changes with it. The date above shows the version you are reading."] },
  ],
};
