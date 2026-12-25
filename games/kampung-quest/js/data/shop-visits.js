/* ============================================================================
 * FILE: shop-visits.js
 * PURPOSE: What there is to see and to do in every furnished shop (KQ.SHOP_VISITS), by the words on its board: three things
 *          to look at up close, then one thing to make or try with one's own hands. Words only; the rules are in
 *          js/sim/shop-visit.js, the pictures and the little models in js/game/visit-show.js.
 * BUSINESS CONTEXT: PLAY-033 ("every shop has an experience: look at things, buy, go through the experience").
 *   Short true facts in plain words; halal food only; nothing can go wrong and nothing is lost by leaving early.
 * SHAPE: see: [[where, emoji, title, words]], where = left | right | back | table | wall | up | front | till;
 *   make: { title, emoji, end, steps }. A step has `say` and one of
 *     pick: [[id, emoji, name, colour]], into: the colour slot of the model it paints (or `art`: a part of the picture);
 *     tap: how often, act: the word on the button, unit; quiz: as pick, with `right` and `yes`;
 *   and `show`: the model from this step on, `hold`: how it is held (tray, hang, floor, hands), `pose`, `sound`.
 *   `at`: the place in the shop, `host`: who says something, `film`, `frame`: as in clinic-visit.js; `clean`: what has
 *   grown is brushed away. `girl`: to do for a girl, in place of `make`; `more`: a button on the last card.
 *   `end` may name the choices: {0} = the first one, {1} = the second (`proper`: names that keep their capital).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/shop-visit.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";

  // prettier-ignore
  const KAMPUNG = {
    "BATIK & KAIN": {
      see: [
        ["left", "🧵", "Rolls of batik", "Wax is drawn on the cloth first. Where there is wax, the dye cannot get in."],
        ["right", "👗", "Baju kurung", "A long loose top with a long skirt. Many families wear the same colour for Hari Raya."],
        ["table", "🌺", "Folded sarongs", "A sarong is one long piece of cloth sewn into a tube. You step in and fold it at the waist."],
      ],
      make: { title: "Make your own batik", emoji: "🎨", end: "Your {0} batik in {1} is ready. Beautiful!", steps: [
        { say: "Choose a pattern for your cloth.", pick: [["flower", "🌺", "Flower", "#e86a8a"], ["leaf", "🍃", "Leaf", "#6aa84f"], ["star", "⭐", "Star", "#f2b632"]], art: "figure", show: "try_cloth", hold: "hang" },
        { say: "Draw the lines with hot wax. The little copper pen is called a canting.", tap: 4, act: "Draw", unit: "line", sound: "scoop", grow: true },
        { say: "Now dip it in the dye. Which colour?", pick: [["red", "🟥", "Red", "#a5322f"], ["blue", "🟦", "Blue", "#2c5a9a"], ["green", "🟩", "Green", "#2f7f5a"]], art: "ground" },
        { say: "Wash the wax out in warm water, and the pattern appears!", tap: 3, act: "Wash", unit: "wash", sound: "pour" },
      ] },
    },
    "MINYAK ATTAR": {
      see: [
        ["left", "🧴", "Little bottles", "Attar is perfume made with oil and no alcohol. One small drop lasts the whole day."],
        ["right", "🌸", "The little drawers", "It takes a very big basket of petals to fill one tiny bottle."],
        ["till", "✨", "Glass stoppers", "The glass stopper keeps the scent in, and it is also used to put a drop on your wrist."],
      ],
      make: { title: "Mix your own attar", emoji: "🌹", end: "{0} with {1}: your very own attar.", steps: [
        { say: "Smell the first bottles. Which flower do you like best?", pick: [["rose", "🌹", "Rose", "#e07a92"], ["jasmine", "🌼", "Jasmine", "#f2dc8a"], ["lavender", "💜", "Lavender", "#a68ad0"]], into: "oil", show: "try_bottle" },
        { say: "Now something deeper to go with it.", pick: [["sandalwood", "🪵", "Sandalwood", "#c99a5a"], ["vanilla", "🍦", "Vanilla", "#ead9a8"], ["lime", "🍋", "Lime", "#cfe07a"]], into: "oil" },
        { say: "Drop by drop into the bottle. Slowly!", tap: 5, act: "Drop", unit: "drop", sound: "sip", grow: true },
        { say: "Which stopper shall we put on it?", pick: [["gold", "🟡", "Gold", "#e0b040"], ["blue", "🔵", "Blue", "#3a78c2"], ["pink", "🩷", "Pink", "#e88ab0"]], into: "cap" },
      ] },
    },
    "NASI PADANG": {
      see: [
        ["till", "🍛", "The glass case", "All the dishes are cooked in the morning. You point, and the cook puts them round your rice."],
        ["wall", "🖼️", "Pictures on the wall", "Nasi padang comes from Padang in West Sumatra. The roofs of the big houses there curve up like buffalo horns."],
        ["back", "🫙", "Jars of spice", "Rendang cooks slowly in coconut milk and spices for hours, until it is dark and soft."],
      ],
      make: { title: "Fill your plate", emoji: "🍽️", end: "{0}, {1} and {2} with rice. That looks good!", steps: [
        { say: "Rice is in the middle. Which main dish?", pick: [["rendang", "🥩", "Beef rendang", "#6b3a1e"], ["chicken", "🍗", "Fried chicken", "#c9822f"], ["fish", "🐟", "Grilled fish", "#b0673a"]], into: "a", show: "try_plate" },
        { say: "Something green keeps you strong.", pick: [["kangkung", "🥬", "Kangkung", "#3f7a35"], ["beans", "🫛", "Long beans", "#6aa03f"], ["cucumber", "🥒", "Cucumber", "#a8cf7a"]], into: "b" },
        { say: "And one more on the side.", pick: [["egg", "🥚", "Egg", "#f6e3a0"], ["tempeh", "🟫", "Tempeh", "#c39a5e"], ["potato", "🥔", "Potato cake", "#d9b05a"]], into: "c" },
      ] },
    },
    "KEDAI KASUT": {
      see: [
        ["left", "👟", "Shoes for every day", "A good shoe bends where your toes bend, and leaves a thumb of space in front."],
        ["right", "👡", "Sandals", "Sandals let your feet breathe. That is nice where it is hot all year."],
        ["table", "👞", "A pair to keep", "A cobbler can sew a loose sole back on, so a good pair lives for years."],
      ],
      make: { title: "Find your size", emoji: "🦶", end: "{0} sandals, just your size!", steps: [
        { say: "Stand on the measuring board. Heel at the back!", tap: 3, act: "Measure", unit: "check", sound: "tap", show: "try_measure", hold: "floor" },
        { say: "Which colour shall the straps be?", pick: [["brown", "🟤", "Brown", "#8a5a34"], ["blue", "🔵", "Blue", "#2c5a9a"], ["red", "🔴", "Red", "#c0392b"]], into: "strap", show: "try_sandals", hold: "tray" },
        { say: "Press the front with your thumb. A little room is just right!", tap: 3, act: "Press", unit: "press", sound: "tap" },
      ] },
    },
    "TEH TARIK": {
      see: [
        ["till", "🫖", "The tea counter", "Strong black tea with milk. The froth on top comes from pouring it again and again."],
        ["back", "🥫", "Tins of tea", "Tea leaves are picked, dried and rolled. The dust that is left makes the strongest cup."],
        ["wall", "🖼️", "Pictures on the wall", "People have met at the kopitiam for more than a hundred years, to eat, talk and read the news."],
      ],
      make: { title: "Pull the tea", emoji: "🫖", end: "Frothy as can be. Your teh tarik is {0}!", steps: [
        { say: "How do you like it?", pick: [["sweet", "🍯", "Sweet", "#c98a4a"], ["light", "🥛", "Milky", "#dcb384"], ["ginger", "🫚", "With ginger", "#b9763a"]], into: "tea", show: "try_mug", hold: "hands" },
        { say: "Pour from one mug to the other, a little higher every time!", tap: 6, act: "Pull", unit: "pull", sound: "pour", pose: "pull" },
      ] },
    },
    PERMAIDANI: {
      see: [
        ["left", "🧶", "Hanging carpets", "Each little dot is a knot tied by hand. A big carpet can take a family a whole year."],
        ["right", "📚", "Rolled rugs", "Turn a corner over: the pattern on the back is as clear as on the front when it is made by hand."],
        ["up", "🏮", "Lanterns", "Lanterns with coloured glass paint the walls when evening comes."],
      ],
      make: { title: "Knot a small rug", emoji: "🧶", end: "A {0} rug with a {1} in the middle.", steps: [
        { say: "Choose the wool for the ground.", pick: [["red", "🔴", "Red", "#9c2f2c"], ["blue", "🔵", "Blue", "#274f86"], ["green", "🟢", "Green", "#2f6a4a"]], art: "ground", show: "try_rug", hold: "hang" },
        { say: "What goes in the middle?", pick: [["star", "✴️", "star", "#e8b84a"], ["diamond", "🔶", "diamond", "#e0823a"], ["flower", "🌸", "flower", "#ec9ab0"]], art: "figure" },
        { say: "Tie the knots, row by row, and press them down with the comb.", tap: 5, act: "Knot", unit: "row", sound: "tap", grow: true },
      ] },
    },
    "ROTI & KEK": {
      see: [
        ["left", "🍞", "Fresh loaves", "Bakers start at three in the morning, so the bread is warm when you wake up."],
        ["right", "🥐", "Buns and jars", "Yeast makes tiny bubbles in the dough. That is why bread is soft and full of holes."],
        ["till", "🍰", "The cake case", "Pandan leaves make the green cakes green, and give them their sweet smell."],
      ],
      make: { title: "Bake a bun", emoji: "🥯", end: "A golden bun with {0}, straight from the oven.", steps: [
        { say: "Wash your hands, then push the dough and fold it.", tap: 5, act: "Knead", unit: "fold", sound: "scoop", show: "try_dough", pose: "press" },
        { say: "It rests and grows. Now what goes on top?", pick: [["coconut", "🥥", "coconut", "#fbf6ea"], ["chocolate", "🍫", "chocolate", "#5a3420"], ["sesame", "🌾", "sesame", "#ecd9a8"]], into: "top", show: "try_bun" },
        { say: "Into the oven it goes. The baker opens the door, because it is very hot!", tap: 1, act: "Bake", unit: "tray", sound: "ding" },
      ] },
    },
    "SONGKOK & BAJU": {
      see: [
        ["left", "🎩", "Songkok", "The songkok is a velvet cap. Boys and men wear it to the mosque and on special days."],
        ["right", "👕", "Baju Melayu", "The short sarong worn over the trousers is called a samping."],
        ["table", "🧵", "Songket", "Songket is woven with gold thread. It shines when you move."],
      ],
      make: { title: "Line a songkok", emoji: "🪡", end: "A songkok with a {0} lining. Very smart!", steps: [
        { say: "Which lining goes inside?", pick: [["gold", "🟡", "gold", "#d9a83a"], ["green", "🟢", "green", "#2f7f5a"], ["red", "🔴", "red", "#a5322f"]], into: "line", show: "try_songkok" },
        { say: "Sew it in, one stitch after the other.", tap: 5, act: "Stitch", unit: "stitch", sound: "tap" },
        { say: "Brush the velvet one way, so that it shines.", tap: 3, act: "Brush", unit: "stroke", sound: "pose" },
      ] },
    },
    "GELAM INN": {
      see: [
        ["left", "🛋️", "The lounge", "Travellers sit here, drink something cool and tell where they come from."],
        ["back", "🗝️", "The key board", "Every room has its hook. A key on the hook means the guest has gone out."],
        ["wall", "⛵", "Find the boat", "Long ago, trading ships waited in the bay for the wind to turn and take them home."],
      ],
      make: { title: "Check in", emoji: "🛎️", end: "Here is your key to the room with the {0}. Sweet dreams!", steps: [
        { say: "Nobody at the desk? Ring the bell, gently.", tap: 2, act: "Ring", unit: "ring", sound: "ding", show: "try_bell" },
        { say: "Which room would you like?", pick: [["sea", "🌊", "sea view", "#2f7fa8"], ["garden", "🌿", "garden view", "#4f8a4a"], ["street", "🏮", "street view", "#c0683a"]], into: "tag", show: "try_key" },
        { say: "Write your name in the guest book.", tap: 3, act: "Write", unit: "letter", sound: "tap" },
      ] },
    },
    "BUKU LAMA": {
      see: [
        ["left", "📚", "Old books", "Old paper smells a little like vanilla. It is the wood in the paper growing old."],
        ["right", "🪜", "The top shelf", "The ladder rolls along the shelf. The oldest books live at the top, where nobody bumps them."],
        ["table", "🔖", "Books to share", "Take care of a book and somebody else can enjoy it after you."],
      ],
      make: { title: "Read a story", emoji: "📖", end: "The end! What a good story.", steps: [
        { say: "Which one shall we open?", pick: [["kancil", "🦌", "Sang Kancil", "#8a5a2c"], ["turtle", "🐢", "The slow turtle", "#4f8a4a"], ["kite", "🪁", "The lost kite", "#c0503a"]], into: "cover", show: "try_book" },
        { say: "Turn the page and read.", tap: 4, act: "Turn page", unit: "page", sound: "tap", pages: {
          kancil: ["Sang Kancil the mousedeer wants to cross the river. It is full of crocodiles!", "'Line up!' he calls. 'The king wants to count you.'", "He hops over their backs. One, two, three ... all the way across.", "'Thank you!' he laughs. Small and clever beats big and strong."],
          turtle: ["Penyu the turtle swims to a far beach. The fish laugh: 'You are so slow!'", "A storm comes. The quick fish are tired out.", "Penyu goes on, one stroke after another.", "She is the first to arrive. Slow and steady gets there."],
          kite: ["Adi's red kite flies away over the roofs.", "He asks the baker, the barber and the boatman. Nobody has seen it.", "A girl waves from the jetty. 'Is this yours? It landed in my boat!'", "Now they fly it together. Adi found his kite, and a friend."],
        } },
      ] },
    },
    "AIS KRIM": {
      see: [
        ["till", "🍨", "The ice cream case", "The case is colder than ice, about 14 degrees below zero, so the scoops stay round."],
        ["wall", "🖼️", "Pictures on the wall", "Out in the street the ice cream uncle still cuts a block and wraps it in a slice of rainbow bread."],
        ["back", "🥫", "Toppings", "Sweetcorn, red beans and palm sugar: in Singapore they all go on ice cream."],
      ],
      make: { title: "Build an ice cream", emoji: "🍦", end: "{0} and {1} with {2} on top!", steps: [
        { say: "The first scoop.", pick: [["corn", "🌽", "Sweetcorn", "#f6d368"], ["mango", "🥭", "Mango", "#f2a03a"], ["yam", "🟣", "Yam", "#b79ad0"]], into: "s1", show: "try_cone1" },
        { say: "And the second one on top of it.", pick: [["coconut", "🥥", "coconut", "#fbf6ea"], ["chocolate", "🍫", "chocolate", "#6b4226"], ["pandan", "🌿", "pandan", "#9ccf7a"]], into: "s2", show: "try_cone2" },
        { say: "What do you sprinkle over it?", pick: [["peanuts", "🥜", "peanuts", "#c98d47"], ["sprinkles", "🌈", "sprinkles", "#e86a8a"], ["jelly", "🟩", "green jelly", "#4fae5a"]], into: "top", show: "try_cone3" },
      ] },
    },
    "STUDIO CAT": {
      see: [
        ["left", "🖼️", "Find the red roof", "Step back to see the whole picture, step close to see the brush strokes."],
        ["table", "🎨", "The easel", "An easel holds the canvas still, so that the painter's hand can move freely."],
        ["right", "🌅", "The same hill again", "The painter paints one place at different hours. The light changes everything."],
      ],
      make: { title: "Paint a picture", emoji: "🖌️", end: "{0} under a {1} sky, by you!", steps: [
        { say: "What shall we paint?", pick: [["sea", "⛵", "A boat at sea", "#2f7fa8"], ["hills", "⛰️", "Green hills", "#5a9a4a"], ["house", "🛖", "A kampung house", "#a8683a"]], art: "scene", show: "try_board", hold: "hang" },
        { say: "Which colour is the sky?", pick: [["blue", "🔵", "blue", "#7ec0e8"], ["orange", "🟠", "orange", "#f4a35a"], ["pink", "🩷", "pink", "#f2a6c0"]], art: "ground" },
        { say: "Big strokes first, small ones last.", tap: 5, act: "Paint", unit: "stroke", sound: "pose", grow: true },
      ] },
    },
    BASIKAL: {
      see: [
        ["left", "🚲", "Bicycles to mend", "The chain carries the push of your legs to the back wheel."],
        ["back", "🛞", "Tyres on the wall", "Air in the tyre makes the ride soft. Too little air, and it is hard to pedal."],
        ["right", "🧰", "Boxes of bolts", "A bicycle has more than a thousand parts, if you count every link of the chain."],
      ],
      make: { title: "Pump the tyre", emoji: "🚲", end: "Tyre hard, {0} bell on. Ready to ride, with your helmet on!", steps: [
        { say: "Push the pump right down, then pull it up again.", tap: 6, act: "Pump", unit: "push", sound: "pose", show: "try_pump", hold: "floor", pose: "press" },
        { say: "It needs a bell. Which one?", pick: [["silver", "⚪", "silver", "#cfd6dc"], ["red", "🔴", "red", "#c8382e"], ["yellow", "🟡", "yellow", "#f0c030"]], into: "bell", show: "try_bikebell", hold: "tray" },
        { say: "Does it ring?", tap: 3, act: "Ring", unit: "ring", sound: "ding" },
      ] },
    },
    PERMAINAN: {
      see: [
        ["left", "🧸", "Wooden toys", "A wooden toy has no battery. You are the battery!"],
        ["back", "🪁", "Wau kites", "The wau bulan is a big Malay kite with a tail like a crescent moon. It hums in the wind."],
        ["table", "🎲", "The play table", "Here you may touch. Build a tower, then put it back for the next child."],
      ],
      make: { title: "Spin a gasing", emoji: "🌀", end: "Your {0} gasing spins and spins!", steps: [
        { say: "A gasing is a spinning top. Which one is yours?", pick: [["red", "🔴", "red", "#c8382e"], ["blue", "🔵", "blue", "#2f6ab8"], ["yellow", "🟡", "yellow", "#f0b52a"]], into: "body", show: "try_top" },
        { say: "Wind the string tight round the top.", tap: 5, act: "Wind", unit: "turn", sound: "tap" },
        { say: "Throw it and pull. Off it goes!", tap: 1, act: "Let go", unit: "throw", sound: "good", spin: 14 },
      ] },
    },
    "KEDAI GAMBAR": {
      see: [
        ["left", "🖼️", "Frames of every size", "A frame keeps dust and damp away from the picture, and tells your eyes: look here!"],
        ["table", "🌅", "A picture still wet", "Oil paint can take weeks to dry. Please look with your eyes only."],
        ["right", "⛵", "Can you see the boat?", "Before there were cameras, painters showed how a place looked. That is how we know old harbours."],
      ],
      make: { title: "Frame a picture", emoji: "🖼️", end: "{0} in a {1} frame. It hangs quite straight!", steps: [
        { say: "Which picture do you like?", pick: [["sea", "⛵", "The boat", "#2f7fa8"], ["hills", "⛰️", "The hills", "#5a9a4a"], ["house", "🛖", "The house", "#a8683a"]], art: "scene", show: "try_board", hold: "hang", full: true },
        { say: "And which frame goes with it?", pick: [["gold", "🟡", "gold", "#d9a83a"], ["dark", "🟤", "dark wood", "#4a2f1f"], ["white", "⚪", "white", "#f2ede2"]], into: "frame" },
        { say: "Tap the little nails in at the back.", tap: 4, act: "Tap", unit: "nail", sound: "tap" },
      ] },
    },
    TANAMAN: {
      see: [
        ["left", "🪴", "Pot plants", "Leaves drink light. Turn the pot now and then, so that it grows straight."],
        ["right", "🌵", "Little cactuses", "A cactus keeps water in its fat stem. Once a week is enough for it."],
        ["back", "🏺", "Clay pots", "A clay pot lets the roots breathe. The hole at the bottom lets the water out."],
      ],
      make: { title: "Plant a seed", emoji: "🌱", end: "A {0}! Give it sun and water at home.", steps: [
        { say: "Which seed shall we plant?", pick: [["sunflower", "🌻", "sunflower", "#f2b632"], ["hibiscus", "🌺", "hibiscus", "#e0485a"], ["orchid", "🌸", "orchid", "#c77ad0"]], into: "flower", show: "try_pot0" },
        { say: "Soil over it, not too deep.", tap: 3, act: "Cover", unit: "scoop", sound: "scoop" },
        { say: "A little water every day ...", tap: 3, act: "Water", unit: "day", sound: "pour", show: "try_pot1" },
        { say: "... and one morning, look!", show: "try_pot2" },
      ] },
    },
    "KEDAI KOPI": {
      see: [
        ["till", "☕", "The coffee counter", "The coffee goes through a cloth filter that looks like a long sock."],
        ["wall", "🖼️", "Pictures on the wall", "Old coffee shops hang up old pictures. Ask a grandparent what they remember."],
        ["back", "🫙", "Biscuit tins", "The tins are square so that none of the shelf is wasted."],
      ],
      make: { title: "Make kaya toast", emoji: "🍞", end: "Crispy toast with {0}. Cut it in two and share!", steps: [
        { say: "Turn the bread over the fire. Not too dark!", tap: 3, act: "Turn", unit: "turn", sound: "sizzle", show: "try_bread" },
        { say: "What do we spread on it?", pick: [["kaya", "🥥", "kaya", "#8aa84a"], ["butter", "🧈", "butter", "#f6dc7a"], ["honey", "🍯", "honey", "#d9962c"]], into: "spread", show: "try_toast" },
        { say: "Press it together and cut it.", tap: 2, act: "Cut", unit: "cut", sound: "tap" },
      ] },
    },
    FARMASI: {
      see: [
        ["left", "💊", "Drawers of medicine", "Medicine is not sweets. Only take it when a grown-up gives it to you."],
        ["right", "🧼", "Soap and plasters", "Washing your hands for twenty seconds sends most germs down the drain."],
        ["table", "🎁", "Boxes with a ribbon", "A small present cheers somebody who is ill. A visit cheers even more."],
      ],
      make: { title: "Pack a first-aid tin", emoji: "🩹", end: "The tin is packed. You know what to do!", steps: [
        { say: "Somebody has a small cut. What goes on it, once it is clean?", quiz: [["plaster", "🩹", "A plaster", "#e8b48a"], ["sticker", "⭐", "A sticker", "#f2b632"], ["leaf", "🍃", "A leaf", "#6aa84f"]], right: "plaster", yes: "Yes! A plaster keeps the dirt out.", show: "try_tin" },
        { say: "What do you do before you help?", quiz: [["wash", "🧼", "Wash my hands", "#7ec0e8"], ["run", "🏃", "Run about", "#e8a13a"], ["shout", "📣", "Shout", "#c0503a"]], right: "wash", yes: "Yes! Clean hands first." },
        { say: "Somebody is badly hurt. Which number calls an ambulance in Singapore?", quiz: [["995", "🚑", "995", "#d9392b"], ["123", "🔢", "123", "#8a8f94"], ["100", "🔢", "100", "#8a8f94"]], right: "995", yes: "Yes! 995, and tell a grown-up at once." },
      ] },
    },
    "RUMAH TEH": {
      see: [
        ["till", "🍵", "Cakes for tea", "Kuih seri muka has two layers: sticky rice below, pandan custard on top."],
        ["back", "🌼", "Dried flowers", "Chrysanthemum, rose and roselle are dried in the shade, so that they keep their colour."],
        ["wall", "🖼️", "Pictures on the wall", "Tea tastes best when nobody hurries. Sit down, look round and take small sips."],
      ],
      make: { title: "Brew flower tea", emoji: "🌼", end: "{0} tea with {1}. Careful, it is hot!", steps: [
        { say: "Which flower goes in the pot?", pick: [["chrysanthemum", "🌼", "Chrysanthemum", "#f2cf5a"], ["roselle", "🌺", "Roselle", "#c8324a"], ["pea", "💙", "Butterfly pea", "#3a5ac0"]], into: "tea", show: "try_tea" },
        { say: "Pour the hot water slowly. The colour comes out by itself.", tap: 4, act: "Pour", unit: "pour", sound: "pour" },
        { say: "And something to go with it?", pick: [["honey", "🍯", "honey", "#d9962c"], ["mint", "🌿", "mint", "#6fae4a"], ["lime", "🍋", "lime", "#cfe07a"]], into: "bit" },
      ] },
    },
    "GUNTING & GAYA": {
      see: [
        ["right", "🧴", "Shampoo shelf", "Hair grows about one centimetre every month."],
        ["back", "🧼", "Clean and tidy", "Everybody gets a fresh towel, and the combs are washed after each guest."],
        ["left", "💈", "The mirrors", "With two mirrors you can see the back of your own head."],
      ],
      make: { title: "A wash and comb", emoji: "💇", end: "Fresh and tidy, with a {0} towel!", steps: [
        { say: "Which towel goes round your shoulders?", pick: [["blue", "🔵", "blue", "#4a8ac8"], ["yellow", "🟡", "yellow", "#f0c850"], ["pink", "🩷", "pink", "#ec9ab8"]], into: "towel", show: "try_towel" },
        { say: "Shampoo! Close your eyes and rub.", tap: 5, act: "Rub", unit: "rub", sound: "scoop" },
        { say: "Rinse, dry, and comb from the ends up.", tap: 4, act: "Comb", unit: "stroke", sound: "pose" },
      ] },
    },
    BARBER: {
      see: [
        ["front", "💈", "The turning pole", "Red, white and blue stripes that turn tell everybody: here is a barber."],
        ["left", "🧴", "Bottles and towels", "Everybody gets a clean towel, and the combs are washed after each guest."],
        ["back", "🪞", "The mirror", "About a hundred thousand hairs grow on one head. Nobody has ever counted all of yours!"],
      ],
      make: { title: "Sit for a trim", emoji: "💈", end: "Neat and tidy, and you smell of {1}!", steps: [
        { at: "chair", host: ["barber", "Come, sit! Which cape do you like?"], say: "Sit back. Which cape goes round your neck?", pick: [["blue", "🔵", "Blue", "#3f78c8"], ["green", "🟢", "Green", "#3a9a68"], ["yellow", "🟡", "Yellow", "#e8b83a"]], into: "cape", show: "try_cape", hold: "worn" },
        { say: "A little water, so that the hair lies flat. It tickles!", tap: 2, act: "Spray", unit: "puff", sound: "spray", face: "laugh" },
        { host: ["barber", "Keep your head still, please."], say: "Snip, snip! Sit very still, like a cat before a bird.", tap: 6, act: "Snip", unit: "snip", sound: "snip", grow: true },
        { say: "Brush the little hairs off the cape.", tap: 3, act: "Brush", unit: "stroke", sound: "pose", clean: true },
        { host: ["barber", "All done. Very smart!"], say: "A drop of lotion behind the ears. Which one?", pick: [["lemon", "🍋", "lemon", "#f5d547"], ["mint", "🌿", "mint", "#6fae4a"], ["rose", "🌹", "rose", "#e0667a"]], art: "scent" },
      ] },
      girl: { title: "Help the barber", emoji: "🧺", end: "Three {0} towels, neat and ready. Thank you for helping!", steps: [
        { say: "The towels are clean and dry. Which ones shall we fold?", pick: [["blue", "🔵", "blue", "#4a8ac8"], ["yellow", "🟡", "yellow", "#f0c850"], ["pink", "🩷", "pink", "#ec9ab8"]], into: "towel", show: "try_towel" },
        { say: "Fold them in half, then roll them up tight.", tap: 3, act: "Roll", unit: "towel", sound: "scoop" },
        { say: "Now wash the comb and shake the water off.", tap: 4, act: "Shake", unit: "shake", sound: "pose" },
      ] },
      more: { label: "Choose a new haircut", icon: "hand", open: "barber_chair" },
    },
    "KEDAI EMAS": {
      see: [
        ["left", "💍", "Rings and bangles", "Gold never rusts. A ring from a thousand years ago still shines."],
        ["right", "⛓️", "Chains of gold", "Gold is sold by weight. The little scale of a goldsmith feels even a feather."],
        ["back", "✨", "Patterns on the wall", "A goldsmith draws a pattern first, then cuts it with a saw as thin as a hair."],
      ],
      make: { title: "Polish a brooch", emoji: "⭐", end: "Your {0} shines like new. It goes back into the case for now.", steps: [
        { say: "Which one shall we polish?", pick: [["star", "⭐", "star", "#f0c040"], ["moon", "🌙", "moon", "#e8c860"], ["flower", "🌼", "flower", "#eab84a"]], art: "shape", show: "try_brooch" },
        { say: "Rub it in small circles with the soft cloth.", tap: 5, act: "Rub", unit: "rub", sound: "pose", shine: true },
        { say: "Put it on the scale. How heavy is it?", tap: 1, act: "Weigh", unit: "try", sound: "ding" },
      ] },
    },
    "BUKU & PENA": {
      see: [
        ["left", "📚", "Story books", "Read a little every day. Ten minutes is already many words."],
        ["right", "✏️", "Boxes of pencils", "One pencil can draw a line many kilometres long."],
        ["table", "📓", "Notebooks", "Write down one good thing from today. It is fun to read next year."],
      ],
      make: { title: "Try the colour pens", emoji: "🖍️", end: "A {1} {0}. It goes up on the wall!", steps: [
        { say: "What shall we draw?", pick: [["star", "⭐", "star", "#f2b632"], ["flower", "🌼", "flower", "#ec9ab0"], ["leaf", "🍃", "leaf", "#6aa84f"]], art: "figure", show: "try_paper", hold: "hang" },
        { say: "With which pen?", pick: [["blue", "🔵", "blue", "#2f6ab8"], ["red", "🔴", "red", "#c8382e"], ["green", "🟢", "green", "#2f8a4a"]], art: "ink" },
        { say: "Colour it in, right up to the line.", tap: 5, act: "Colour", unit: "stroke", sound: "pose", grow: true },
      ] },
    },
    "KEDAI PANTAI": {
      see: [
        ["left", "👒", "Sun hats", "The sun is strongest around the middle of the day. A wide hat shades your face and your neck."],
        ["back", "🪁", "Beach kites", "At the beach the wind comes in from the sea in the afternoon. That is the time for kites."],
        ["right", "🩴", "Beach slippers", "Dry sand gets very hot. Slippers keep your feet happy on the way to the water."],
      ],
      make: { title: "Pack a beach bag", emoji: "🏖️", end: "{0}, {1} and {2}. Off to the beach!", steps: [
        { say: "Something to play with.", pick: [["bucket", "🪣", "A bucket", "#f2b632"], ["ball", "🏐", "A ball", "#e8554a"], ["kite", "🪁", "A kite", "#3a86d8"]], into: "a", show: "try_basket" },
        { say: "Something against the sun.", pick: [["hat", "👒", "a hat", "#e8d8a8"], ["cream", "🧴", "sun cream", "#f7f7f7"], ["shirt", "👕", "a swim shirt", "#4aa3c7"]], into: "b" },
        { say: "And something for a thirsty swimmer.", pick: [["water", "💧", "water", "#7fd0f0"], ["coconut", "🥥", "a coconut", "#8aa84a"], ["orange", "🍊", "an orange", "#f2943a"]], into: "c" },
      ] },
    },
    "KEDAI RUNCIT": {
      see: [
        ["left", "🥫", "Tins and jars", "Food in a tin has been sealed and heated, so it keeps for a long time without a fridge."],
        ["right", "🧼", "Soap and sponges", "A shop under the block sells what people run out of: soap, batteries, thread, light bulbs."],
        ["till", "🧮", "The shopkeeper's sums", "Many shopkeepers used to add up on an abacus, faster than you can type!"],
      ],
      make: { title: "Be the shopkeeper", emoji: "🛒", end: "Well counted! The neighbour says thank you.", steps: [
        { say: "Rice costs 5 and eggs cost 3. How much is that together?", quiz: [["eight", "8️⃣", "Eight", "#6fbf73"], ["six", "6️⃣", "Six", "#f2b632"], ["ten", "🔟", "Ten", "#e8829a"]], right: "eight", yes: "Yes! Five and three make eight.", show: "try_tin" },
        { say: "Pack it all into the bag.", tap: 4, act: "Pack", unit: "thing", sound: "tap" },
        { say: "She pays with a 10. How much does she get back?", quiz: [["two", "2️⃣", "Two", "#6fbf73"], ["three", "3️⃣", "Three", "#f2b632"], ["one", "1️⃣", "One", "#e8829a"]], right: "two", yes: "Yes! Eight and two make ten." },
      ] },
    },
    "MINI MART": {
      see: [
        ["left", "🥛", "The cold shelf", "Milk, eggs and tofu live in the fridge. Close the door quickly to keep the cold in."],
        ["right", "🏷️", "Everything in its row", "Food on one side, drinks on the other. Most of it came to Singapore by ship."],
        ["front", "🍊", "Fruit crates", "Pick fruit with your eyes first. A gentle press tells you if it is ripe."],
      ],
      make: { title: "Fill a basket", emoji: "🧺", end: "{0}, {1} and {2}. A good basket for breakfast!", steps: [
        { say: "Something for energy.", pick: [["bread", "🍞", "Bread", "#d39a4e"], ["oats", "🥣", "Oats", "#d9c08a"], ["rice", "🍚", "Rice", "#f4f0e4"]], into: "a", show: "try_basket" },
        { say: "Something to grow strong.", pick: [["eggs", "🥚", "eggs", "#f0d8b8"], ["milk", "🥛", "milk", "#f7f7f7"], ["beans", "🫘", "beans", "#8a3f2f"]], into: "b" },
        { say: "And something fresh.", pick: [["apples", "🍎", "apples", "#d9392b"], ["oranges", "🍊", "oranges", "#f2943a"], ["lemons", "🍋", "lemons", "#f5d547"]], into: "c" },
      ] },
    },
  };

  // prettier-ignore
  const HARAMAIN = {
    DATES: {
      see: [
        ["front", "🌴", "Boxes of dates", "Ajwa dates grow round Madinah. They are dark and soft."],
        ["back", "🫙", "Date syrup", "Syrup from dates is dark and sweet, like honey from a tree."],
        ["till", "🌙", "Dates for iftar", "Many people break their fast with dates and water, as the Prophet, peace be upon him, did."],
      ],
      make: { title: "Taste three dates", emoji: "🌴", end: "Your favourite is {0}. Good choice!", proper: true, steps: [
        { say: "Say Bismillah, then try Ajwa, Sukkari and Mabroom, one after the other.", tap: 3, act: "Taste", unit: "date", sound: "bite", show: "try_dates", pose: "snack" },
        { say: "Which one did you like best?", pick: [["ajwa", "🟤", "Ajwa, dark and soft", "#3a2018"], ["sukkari", "🟡", "Sukkari, golden and sweet", "#c98d3a"], ["mabroom", "🟠", "Mabroom, long and chewy", "#8a4a24"]], into: "pick" },
      ] },
    },
    SPICES: {
      see: [
        ["front", "🌶️", "Sacks of spice", "Red is paprika, yellow is turmeric, green is cardamom. Breathe in, but not too close!"],
        ["back", "🗄️", "Little drawers", "Every drawer has its own smell. The seller finds them with his eyes closed."],
        ["till", "🌷", "Light as air", "Saffron is so light that you need the threads of many flowers for one spoon."],
      ],
      make: { title: "Grind a spice mix", emoji: "🥣", end: "{0} and {1}: that will make a fine kabsa.", steps: [
        { say: "First into the mortar:", pick: [["cardamom", "🟢", "Cardamom", "#8fae6a"], ["cumin", "🟤", "Cumin", "#a07a42"], ["paprika", "🔴", "Paprika", "#b5402a"]], into: "spice", show: "try_mortar" },
        { say: "And with it:", pick: [["cinnamon", "🪵", "cinnamon", "#9a5a2c"], ["turmeric", "🟡", "turmeric", "#e0a52a"], ["pepper", "⚫", "pepper", "#4a4038"]], into: "spice" },
        { say: "Push and turn the pestle until it is fine.", tap: 6, act: "Grind", unit: "turn", sound: "scoop", pose: "press" },
      ] },
    },
    "ATTAR & OUD": {
      see: [
        ["front", "🧴", "Oud bottles", "Oud is a dark, sweet wood. A tiny chip on hot coal fills the whole room."],
        ["back", "🌹", "Taif roses", "Roses grow in the cool hills of Taif, near Makkah. They are picked before the sun is up."],
        ["till", "🤲", "A drop on the wrist", "Smelling nice for the mosque is a sunnah."],
      ],
      make: { title: "Mix your own attar", emoji: "🌹", end: "{0} with {1}. It smells wonderful.", steps: [
        { say: "Which one first?", pick: [["rose", "🌹", "Taif rose", "#e07a92"], ["oud", "🪵", "Oud", "#6b4226"], ["musk", "🤍", "White musk", "#efe6d2"]], into: "oil", show: "try_bottle" },
        { say: "And a second one?", pick: [["amber", "🟠", "amber", "#d9862c"], ["saffron", "🟡", "saffron", "#e8b030"], ["sandalwood", "🟤", "sandalwood", "#c99a5a"]], into: "oil" },
        { say: "Drop by drop. Slowly!", tap: 5, act: "Drop", unit: "drop", sound: "sip", grow: true },
      ] },
    },
    "PRAYER MATS": {
      see: [
        ["front", "🕌", "Stacks of mats", "A prayer mat keeps your place clean, anywhere in the world."],
        ["back", "🧵", "Rugs on the wall", "Every town weaves its own pattern. Can you find the diamonds and the little stars?"],
        ["till", "🌀", "Rolled and ready", "A mat is easy to carry. Roll it up, and the pattern stays clean inside."],
      ],
      make: { title: "Choose a mat", emoji: "🕌", end: "A {0} mat with a {1} border. Roll it up and take care of it.", steps: [
        { say: "Which colour is it?", pick: [["green", "🟢", "green", "#2f6a4a"], ["red", "🔴", "red", "#8f2f34"], ["blue", "🔵", "blue", "#274f86"]], art: "ground", show: "try_mat", hold: "hang", full: true },
        { say: "And the border?", pick: [["gold", "🟡", "gold", "#e0b040"], ["white", "⚪", "white", "#f2ead8"], ["brown", "🟤", "brown", "#7a4a2a"]], art: "ink" },
        { say: "Feel it with your hand. Is it soft enough for your forehead?", tap: 3, act: "Feel", unit: "stroke", sound: "pose" },
      ] },
    },
    CARPETS: {
      see: [
        ["front", "🧶", "Wool rugs", "Sheep's wool keeps you warm at night and cool by day."],
        ["back", "🪢", "Hanging carpets", "Desert families wove their tents, bags and rugs from the wool of their own animals."],
        ["till", "🔴", "Red from a root", "The old red comes from the root of a plant called madder."],
      ],
      make: { title: "Weave a rug", emoji: "🧶", end: "A {0} rug with a {1}. Well woven!", steps: [
        { say: "Choose the wool.", pick: [["red", "🔴", "red", "#9c2f2c"], ["black", "⚫", "black", "#2a2624"], ["sand", "🟤", "sand", "#b58a5a"]], art: "ground", show: "try_rug", hold: "hang" },
        { say: "And the pattern?", pick: [["diamond", "🔶", "diamond", "#e0823a"], ["star", "✴️", "star", "#e8b84a"], ["flower", "🌸", "flower", "#ec9ab0"]], art: "figure" },
        { say: "Over, under, over, under, and press it down.", tap: 5, act: "Weave", unit: "row", sound: "tap", grow: true },
      ] },
    },
    "COFFEE BEANS": {
      see: [
        ["front", "🫘", "Green and roasted beans", "Coffee beans are green at first. The fire makes them brown."],
        ["back", "🥫", "Tins for the road", "A tin keeps the smell in. Pilgrims take one home for the family."],
        ["till", "🟢", "The green sack", "That is cardamom. A little of it goes into Arabic coffee and makes it smell sweet."],
      ],
      make: { title: "Serve a guest", emoji: "🫖", end: "Coffee with {0} for the guest, and a date for you!", steps: [
        { say: "Arabic coffee is golden and light. What goes in?", pick: [["cardamom", "🟢", "cardamom", "#8fae6a"], ["saffron", "🟡", "saffron", "#e8b030"], ["clove", "🟤", "cloves", "#6b3f26"]], into: "bit", show: "try_dallah" },
        { say: "Hold the pot in your left hand and pour only a little. That is polite!", tap: 3, act: "Pour", unit: "cup", sound: "pour" },
        { say: "Give the cup with your right hand. The oldest guest comes first.", tap: 1, act: "Serve", unit: "cup", sound: "good", pose: "take" },
      ] },
    },
    LANTERNS: {
      see: [
        ["front", "🏮", "Brass lanterns", "Every side is a little window of glass, so the light goes out all round."],
        ["back", "🕯️", "Before electric light", "Long ago the streets were lit with oil lamps, and a man went round to light them."],
        ["up", "✨", "Coloured glass", "Red, green and blue glass get their colour from metals melted into the sand."],
      ],
      make: { title: "Light a lantern", emoji: "🏮", end: "A {0} light for the whole street!", steps: [
        { say: "Which glass shall we put in?", pick: [["blue", "🔵", "blue", "#4a8ae0"], ["green", "🟢", "green", "#4fb06a"], ["amber", "🟠", "amber", "#f2a03a"]], into: "glass", show: "try_lantern" },
        { say: "Polish the brass.", tap: 3, act: "Polish", unit: "rub", sound: "pose" },
        { say: "Ready? Switch it on!", tap: 1, act: "Light", unit: "try", sound: "ding", glow: true },
      ] },
    },
    HONEY: {
      see: [
        ["front", "🍯", "Honey and nuts", "A bee flies to many hundreds of flowers for one little spoon of honey."],
        ["back", "🫙", "Light and dark", "The colour comes from the flower. Light honey is mild, dark honey is strong."],
        ["till", "🐝", "Thank the bees", "Bees build rooms with six sides. No wax and no space is wasted."],
      ],
      make: { title: "Taste the honey", emoji: "🍯", end: "{0} honey it is. Alhamdulillah!", steps: [
        { say: "Say Bismillah, then taste a drop from each jar.", tap: 3, act: "Taste", unit: "drop", sound: "sip", show: "try_honey", pose: "snack" },
        { say: "Which one did you like best?", pick: [["sidr", "🟤", "Sidr", "#8a4a1e"], ["acacia", "🟡", "Acacia", "#f0c45a"], ["flowers", "🌼", "Wild flower", "#d9902c"]], into: "honey" },
      ] },
    },
    "ROSE WATER": {
      see: [
        ["front", "🌹", "Little bottles", "Each bottle holds rose water. It smells like a whole garden in the morning."],
        ["back", "🫙", "Rows on the shelf", "The pink bottles stand in rows, the small ones in front and the tall ones behind."],
        ["till", "🌸", "The rose season", "Roses bloom in Ta'if from March to the end of April. Then the pickers are busy."],
      ],
      make: { title: "Tie a ribbon", emoji: "🎀", end: "A {0} ribbon. What a pretty gift!", steps: [
        { say: "Choose a bottle to take home for your family.", tap: 2, act: "Choose", unit: "look", sound: "tap", show: "try_bottle" },
        { say: "Which ribbon shall we tie round its neck?", pick: [["pink", "🌸", "pink", "#e58fa6"], ["green", "🍃", "green", "#3f8f5a"], ["gold", "✨", "gold", "#d9a22b"]], into: "oil" },
      ] },
    },
    FRUIT: {
      see: [
        ["front", "🍇", "Fruit from the hills", "Grapes, figs and pomegranates sit in baskets, cool from the hill air."],
        ["back", "🍑", "Soft ones at the back", "The softest fruit is kept at the back, so that nothing gets squashed."],
        ["till", "💧", "Wash it first", "Wash fruit in clean water, say Bismillah, and enjoy it."],
      ],
      make: { title: "Fill a fruit basket", emoji: "🧺", end: "{0} and {1}: a basket to share.", steps: [
        { say: "First into the basket:", pick: [["grape", "🍇", "Grapes", "#6a3f8a"], ["pomegranate", "🔴", "Pomegranates", "#b5303a"], ["fig", "🟣", "Figs", "#7a4a6a"]], into: "pick", show: "try_basket_0" },
        { say: "And with it:", pick: [["peach", "🍑", "peaches", "#e8965a"], ["apricot", "🟠", "apricots", "#e09030"], ["apple", "🍏", "apples", "#8ab040"]], into: "pick" },
      ] },
    },
    "ROSE HOUSE": {
      see: [
        ["front", "🌹", "Baskets of petals", "About 10,000 to 20,000 roses go into one copper pot. That is a lot of picking!"],
        ["back", "⚗️", "The copper still", "The pot is heated, the rose steam goes down a pipe, and it cools into rose water."],
        ["table", "💧", "Precious oil", "It takes about 12,000 roses to make one tola of rose oil, a very small bottle."],
      ],
      make: { title: "Make rose water", emoji: "🌹", end: "Your bottle of {0} rose water is ready. Alhamdulillah!", steps: [
        { say: "Pick the petals off the roses and drop them in the basket.", tap: 6, act: "Pick", unit: "petal", sound: "tap", show: "try_basket_0" },
        { say: "Tip the petals into the copper pot, with clean water.", tap: 4, act: "Fill", unit: "scoop", sound: "scoop", pose: "press" },
        { say: "Light the gentle fire under the pot, and wait for the steam.", tap: 3, act: "Light", unit: "spark", sound: "tap" },
        { say: "Which bottle shall catch your rose water?", pick: [["pink", "🌸", "pink", "#e58fa6"], ["clear", "💧", "clear", "#bfe0ee"], ["green", "🍃", "green", "#8fc0a0"]], into: "oil", show: "try_bottle" },
        { say: "Fill the bottle drop by drop. Slowly!", tap: 5, act: "Drop", unit: "drop", sound: "sip", grow: true },
      ] },
    },
    BOOKS: {
      see: [
        ["front", "📖", "Story books", "The stories of the prophets are told here in many languages."],
        ["back", "📚", "From right to left", "Arabic is read from right to left, so an Arabic book opens from the other side."],
        ["till", "🐪", "Tales of long journeys", "Long ago the journey to Makkah took months, on camels and ships."],
      ],
      make: { title: "Read a story", emoji: "📖", end: "The end! What a good story.", steps: [
        { say: "Which one shall we open?", pick: [["camel", "🐪", "The thirsty camel", "#c79a5a"], ["well", "💧", "The well", "#4a8ac8"], ["star", "⭐", "The guiding star", "#3a3f7a"]], into: "cover", show: "try_book" },
        { say: "Turn the page and read.", tap: 4, act: "Turn page", unit: "page", sound: "tap", pages: {
          camel: ["A camel walks for days with heavy bags. At last there is water!", "A small bird is thirsty too, but the bucket is too deep.", "The camel drinks slowly and lets the water drip from its lip.", "The bird drinks and sings. The road feels shorter now."],
          well: ["Hajar runs between two hills, looking for water for her baby son.", "Seven times she goes, from Safa to Marwah, and trusts in Allah.", "Then water springs up at the baby's feet: Zamzam!", "People still walk where she walked, and drink from the same well."],
          star: ["A caravan is lost at night. Every dune looks the same.", "A girl points up. 'My grandfather showed me that star. It stands in the north.'", "They follow it until the sky turns pink.", "And there is the oasis. Knowing one star is enough."],
        } },
      ] },
    },
    SANDALS: {
      see: [
        ["front", "👡", "Leather sandals", "The leather is cut in one piece, so that there is no seam to rub your foot."],
        ["back", "👣", "Rows of sizes", "Pilgrims walk many kilometres every day. Soft old sandals are best."],
        ["till", "🧵", "The strong thread", "The thread is rubbed with beeswax to keep the water out."],
      ],
      make: { title: "Find your size", emoji: "🦶", end: "{0} sandals, just your size!", steps: [
        { say: "Stand on the measuring board. Heel at the back!", tap: 3, act: "Measure", unit: "check", sound: "tap", show: "try_measure", hold: "floor" },
        { say: "Which leather do you like?", pick: [["brown", "🟤", "Brown", "#8a5a34"], ["sand", "🟡", "Sand", "#d0a468"], ["black", "⚫", "Black", "#2a2624"]], into: "strap", show: "try_sandals", hold: "tray" },
        { say: "Press the front with your thumb. A little room is just right!", tap: 3, act: "Press", unit: "press", sound: "tap" },
      ] },
    },
    FABRICS: {
      see: [
        ["front", "🧶", "Soft piles", "Wool keeps you warm at night, and cotton keeps you cool by day."],
        ["back", "🌈", "Rolls of cloth", "White cotton is worn most here. It throws the sun back and keeps you cool."],
        ["till", "✂️", "Twice and once", "The seller measures the cloth twice and cuts it once. So nothing is wasted."],
      ],
      make: { title: "Feel the cloth", emoji: "🧣", end: "A {1} shawl of {0}, folded neatly.", steps: [
        { say: "Touch all three. Which one feels best?", pick: [["cotton", "☁️", "cotton", "#f2ede2"], ["wool", "🐑", "wool", "#c9b08a"], ["linen", "🌾", "linen", "#d9c8a0"]], art: "ground", show: "try_cloth", hold: "hang", full: true },
        { say: "And in which colour?", pick: [["green", "🟢", "green", "#2f7f5a"], ["blue", "🔵", "blue", "#2c5a9a"], ["white", "⚪", "white", "#f7f4ec"]], art: "ground" },
        { say: "Fold it, corner to corner.", tap: 3, act: "Fold", unit: "fold", sound: "pose" },
      ] },
    },
    POTTERY: {
      see: [
        ["front", "🏺", "Water jars", "Water sweats through the clay and dries on the outside. That keeps the inside cool."],
        ["back", "🎨", "Painted bowls", "The colours are powdered glass. In the kiln they melt and shine."],
        ["till", "🔥", "Baked in the kiln", "The kiln is five times hotter than an oven at home."],
      ],
      make: { title: "Shape a pot", emoji: "🏺", end: "A {0} pot, made by you!", steps: [
        { say: "Wet hands, and the wheel turns. Press in the middle.", tap: 2, act: "Press", unit: "press", sound: "scoop", show: "try_clay0", spin: 3 },
        { say: "Now pull the sides up, very gently.", tap: 3, act: "Pull up", unit: "pull", sound: "scoop", show: "try_clay1", spin: 3 },
        { say: "Which glaze do we paint on?", pick: [["blue", "🔵", "blue", "#2f6ab8"], ["green", "🟢", "green", "#3f8a5a"], ["white", "⚪", "white", "#efe9da"]], into: "glaze", show: "try_clay2" },
      ] },
    },
    SWEETS: {
      see: [
        ["front", "🍰", "Behind the glass", "Good baklava has many thin layers. You can hear them crack."],
        ["back", "🍯", "Jars of syrup", "The syrup is poured on while the tray is hot. Listen to it sing!"],
        ["till", "🎁", "Something to give", "A box of sweets is a fine thing to bring when you visit somebody."],
      ],
      make: { title: "Make baklava", emoji: "🍰", end: "Baklava with {0}. One for you, and one for a friend.", steps: [
        { say: "Lay the thin sheets one on top of the other, with butter between.", tap: 5, act: "Lay", unit: "layer", sound: "pose", show: "try_sheets", grow: true },
        { say: "Which nuts go in the middle?", pick: [["pistachio", "🟢", "pistachios", "#8fae4a"], ["walnut", "🟤", "walnuts", "#9a6a3c"], ["almond", "🟡", "almonds", "#e6cfa0"]], into: "nut", show: "try_baklava" },
        { say: "Cut it into diamonds before it is baked.", tap: 3, act: "Cut", unit: "cut", sound: "tap" },
      ] },
    },
    BREAD: {
      see: [
        ["front", "🫓", "Warm flat bread", "The bread is best while it is warm, with beans or cheese."],
        ["back", "🌾", "Rows of loaves", "Wheat has been baked into bread here for thousands of years."],
        ["till", "🔥", "From the tannour", "The dough sticks to the hot wall of the round oven and is done in about a minute."],
      ],
      make: { title: "Bake flat bread", emoji: "🫓", end: "Warm bread with {0}. Break it with your friends!", steps: [
        { say: "Stretch the dough until it is as wide as a plate.", tap: 4, act: "Stretch", unit: "pull", sound: "scoop", show: "try_dough", pose: "press" },
        { say: "What do we sprinkle on it?", pick: [["sesame", "🌾", "sesame", "#f3e6c0"], ["zaatar", "🌿", "za'atar", "#7a8a3f"], ["nigella", "⚫", "black seed", "#2a2624"]], into: "top", show: "try_flat" },
        { say: "The baker puts it in the oven for you. Hot!", tap: 1, act: "Bake", unit: "bread", sound: "ding" },
      ] },
    },
    TOYS: {
      see: [
        ["front", "🧸", "Teddy bears", "Look at their faces: every bear is a little different. Which one looks like a friend?"],
        ["back", "🪀", "Tops and balls", "Children here have played with spinning tops for a very long time."],
        ["till", "🧱", "Building blocks", "Put the big blocks at the bottom, and the tower will stand."],
      ],
      make: { title: "Dress the camel", emoji: "🐪", end: "A camel with a {0} saddle cloth, ready for the caravan.", steps: [
        { say: "Which cloth goes on its back?", pick: [["red", "🔴", "red", "#b5342c"], ["blue", "🔵", "blue", "#2f6ab8"], ["green", "🟢", "green", "#2f8a4a"]], into: "rug", show: "try_camel" },
        { say: "Pull it along. Clop, clop, clop!", tap: 4, act: "Pull", unit: "step", sound: "step" },
      ] },
    },
    "KUFIS & CAPS": {
      see: [
        ["front", "📿", "Baskets of beads", "The beads are of wood, stone and glass."],
        ["back", "🧢", "Rows of kufis", "A kufi is a small round cap. In every country it looks a little different."],
        ["till", "🪡", "Fine stitches", "One white kufi can have thousands of stitches."],
      ],
      make: { title: "Stitch a kufi", emoji: "🪡", end: "A white kufi with {0} stitching. MashaAllah!", steps: [
        { say: "Which thread do you like?", pick: [["gold", "🟡", "gold", "#d9a83a"], ["blue", "🔵", "blue", "#2f6ab8"], ["green", "🟢", "green", "#2f8a4a"]], into: "line", show: "try_kufi" },
        { say: "Round and round, one stitch after the other.", tap: 6, act: "Stitch", unit: "stitch", sound: "tap" },
      ] },
    },
  };

  KQ.SHOP_VISITS = { kampung: KAMPUNG, haramain: HARAMAIN };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
