// What the seeded data is made of: Ferrule's plans and features, where its accounts come from,
// and the people who use Tidemark. Every index in an event or an account points into these lists,
// so the order of a list is part of the data.

package dev.polymorph.examples.tidemark

/** A value of a dimension: the key a filter or a rule names, and the words a person reads. */
interface Labelled {
    val key: String
    val label: String
}

data class Plan(override val key: String, override val label: String, /** US cents a seat a month. */ val seatPrice: Int) : Labelled

data class Named(override val key: String, override val label: String, /** How often the seed draws it. */ val weight: Double) : Labelled

data class Person(val id: String, val name: String, val title: String) {
    /** The first name, which the greeting and the sign-in button use. */
    val first: String get() = name.substringBefore(' ')
}

object Catalog {
    const val PRODUCT = "Tidemark"
    const val MEASURED = "Ferrule"

    val PLANS = listOf(
        Plan("free", "Free", 0),
        Plan("starter", "Starter", 800),
        Plan("team", "Team", 1500),
        Plan("business", "Business", 2800),
    )

    val COUNTRIES = listOf(
        Named("us", "United States", 30.0),
        Named("gb", "United Kingdom", 11.0),
        Named("de", "Germany", 10.0),
        Named("in", "India", 9.0),
        Named("br", "Brazil", 7.0),
        Named("ca", "Canada", 6.0),
        Named("fr", "France", 6.0),
        Named("au", "Australia", 5.0),
        Named("jp", "Japan", 4.0),
        Named("nl", "Netherlands", 4.0),
        Named("mx", "Mexico", 3.0),
        Named("ae", "United Arab Emirates", 2.0),
        Named("ba", "Bosnia and Herzegovina", 1.0),
        Named("vc", "Saint Vincent and the Grenadines", 0.2),
    )

    /** The index of the channel that exists only during the launch. */
    const val LAUNCH_CHANNEL = 6

    val CHANNELS = listOf(
        Named("organic", "Organic search", 30.0),
        Named("paid", "Paid search", 18.0),
        Named("referral", "Referral", 16.0),
        Named("content", "Content and newsletter", 14.0),
        Named("partner", "Partner marketplace", 9.0),
        Named("social", "Social", 8.0),
        Named("launch", "Launch week", 0.0),
    )

    val DEVICES = listOf(
        Named("desktop", "Desktop", 62.0),
        Named("mobile", "Mobile", 30.0),
        Named("tablet", "Tablet", 8.0),
    )

    val FEATURES = listOf(
        Named("boards", "Boards", 34.0),
        Named("docs", "Docs", 24.0),
        Named("automations", "Automations", 14.0),
        Named("reports", "Reports", 12.0),
        Named("integrations", "Integrations", 10.0),
        Named("api", "API", 6.0),
    )

    /** The stand-in accounts. All three work on Ferrule's growth team. */
    val PEOPLE = listOf(
        Person("noor", "Noor Castellanos", "Head of growth"),
        Person("tobias", "Tobias Lindqvist", "Product analyst"),
        Person("amara", "Amara Okonkwo-Reyes", "Lifecycle marketer"),
    )

    fun person(id: String?): Person? = PEOPLE.firstOrNull { it.id == id }

    /** The halves a company name is drawn from. */
    val NAME_FIRST = listOf(
        "Alder", "Amber", "Anvil", "Aster", "Basalt", "Birch", "Bramble", "Brine", "Cedar", "Cinder",
        "Clover", "Cobble", "Copper", "Coral", "Corvid", "Dapple", "Delta", "Dune", "Ember", "Fable",
        "Fallow", "Fennel", "Fjord", "Flax", "Gable", "Garnet", "Glade", "Hazel", "Heron", "Hollow",
        "Indigo", "Juniper", "Kelp", "Kiln", "Lark", "Laurel", "Linden", "Loom", "Marlow", "Meadow",
        "Mica", "Moss", "Nettle", "Oriel", "Osier", "Otter", "Pewter", "Pippin", "Quarry", "Quill",
        "Rook", "Rowan", "Saffron", "Sable", "Sorrel", "Spindle", "Tansy", "Thistle", "Tinder", "Umber",
        "Vesper", "Wicker", "Willow", "Wren", "Yarrow", "Zephyr",
    )

    val NAME_SECOND = listOf(
        "Analytics", "Architects", "Bakery", "Bikes", "Books", "Brewing", "Capital", "Clinic",
        "Collective", "Consulting", "Dairy", "Design", "Dynamics", "Editions", "Energy", "Fabrication",
        "Films", "Foods", "Freight", "Games", "Gardens", "Health", "Homes", "Instruments", "Kitchens",
        "Labs", "Legal", "Logistics", "Makers", "Media", "Mobility", "Outfitters", "Partners", "Pharmacy",
        "Press", "Records", "Robotics", "Schools", "Software", "Studio", "Supply", "Systems", "Travel",
        "Ventures", "Works",
    )
}
