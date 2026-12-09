// WAEW Game Show — built-in content.
// Every list is one item per line. Use " :: " to separate parts.
// All of these can also be edited inside the app (Library → Edit list).
window.WAEW_DATA = {};

// ---------- GUESS THE FLAG ----------
// "Country" (the app looks up "Flag of <Country>" on Wikipedia). Put "the " in front where Wikipedia does.
WAEW_DATA.flagsEasy = `
United Arab Emirates
Saudi Arabia
Qatar
Kuwait
Oman
Bahrain
Egypt
Jordan
Lebanon
Morocco
the United States
the United Kingdom
Canada
Mexico
Brazil
Argentina
France
Germany
Italy
Spain
Portugal
the Netherlands
Belgium
Switzerland
Sweden
Norway
Denmark
Ireland
Greece
Turkey
Russia
Ukraine
China
Japan
South Korea
India
Pakistan
Australia
New Zealand
South Africa
Nigeria
Jamaica
Israel
Palestine
Iraq
Syria
Algeria
Tunisia
Poland
Croatia
`;
WAEW_DATA.flagsHard = `
Afghanistan
Albania
Andorra
Angola
Antigua and Barbuda
Armenia
Austria
Azerbaijan
the Bahamas
Bangladesh
Barbados
Belarus
Belize
Benin
Bhutan
Bolivia
Bosnia and Herzegovina
Botswana
Brunei
Bulgaria
Burkina Faso
Burundi
Cambodia
Cameroon
Cape Verde
the Central African Republic
Chad
Chile
Colombia
the Comoros
the Democratic Republic of the Congo
the Republic of the Congo
Costa Rica
Cuba
Cyprus
the Czech Republic
Djibouti
Dominica
the Dominican Republic
East Timor
Ecuador
El Salvador
Equatorial Guinea
Eritrea
Estonia
Eswatini
Ethiopia
Fiji
Finland
Gabon
the Gambia
Georgia (country)
Ghana
Grenada
Guatemala
Guinea
Guinea-Bissau
Guyana
Haiti
Honduras
Hungary
Iceland
Indonesia
Iran
Ivory Coast
Kazakhstan
Kenya
Kiribati
Kosovo
Kyrgyzstan
Laos
Latvia
Lesotho
Liberia
Libya
Liechtenstein
Lithuania
Luxembourg
Madagascar
Malawi
Malaysia
the Maldives
Mali
Malta
the Marshall Islands
Mauritania
Mauritius
the Federated States of Micronesia
Moldova
Monaco
Mongolia
Montenegro
Mozambique
Myanmar
Namibia
Nauru
Nepal
Nicaragua
Niger
North Korea
North Macedonia
Palau
Panama
Papua New Guinea
Paraguay
Peru
the Philippines
Romania
Rwanda
Saint Kitts and Nevis
Saint Lucia
Saint Vincent and the Grenadines
Samoa
San Marino
São Tomé and Príncipe
Senegal
Serbia
Seychelles
Sierra Leone
Singapore
Slovakia
Slovenia
the Solomon Islands
Somalia
South Sudan
Sri Lanka
Sudan
Suriname
Taiwan
Tajikistan
Tanzania
Thailand
Togo
Tonga
Trinidad and Tobago
Turkmenistan
Tuvalu
Uganda
Uruguay
Uzbekistan
Vanuatu
Vatican City
Venezuela
Vietnam
Yemen
Zambia
Zimbabwe
`;

// ---------- GUESS THE COUNTRY FROM THE FOOD ----------
// Wikipedia article :: answer (country) :: dish name shown on reveal
WAEW_DATA.food = `
Sushi :: Japan :: Sushi
Ramen :: Japan :: Ramen
Okonomiyaki :: Japan :: Okonomiyaki
Neapolitan pizza :: Italy :: Neapolitan pizza
Lasagna :: Italy :: Lasagna
Risotto :: Italy :: Risotto
Paella :: Spain :: Paella
Churro :: Spain :: Churros
Taco :: Mexico :: Tacos
Chiles en nogada :: Mexico :: Chiles en nogada
Croissant :: France :: Croissant
Ratatouille :: France :: Ratatouille
Crêpe :: France :: Crêpes
Pad thai :: Thailand :: Pad thai
Tom yum :: Thailand :: Tom yum
Phở :: Vietnam :: Phở
Bánh mì :: Vietnam :: Bánh mì
Kimchi :: South Korea :: Kimchi
Bibimbap :: South Korea :: Bibimbap
Poutine :: Canada :: Poutine
Fish and chips :: United Kingdom :: Fish and chips
Full breakfast :: United Kingdom :: Full English breakfast
Haggis :: Scotland :: Haggis
Pierogi :: Poland :: Pierogi
Goulash :: Hungary :: Goulash
Moussaka :: Greece :: Moussaka
Souvlaki :: Greece :: Souvlaki
Feijoada :: Brazil :: Feijoada
Pão de queijo :: Brazil :: Pão de queijo
Ceviche :: Peru :: Ceviche
Asado :: Argentina :: Asado
Bobotie :: South Africa :: Bobotie
Injera :: Ethiopia :: Injera
Tajine :: Morocco :: Tagine
Koshary :: Egypt :: Koshari
Ful medames :: Egypt :: Ful medames
Mansaf :: Jordan :: Mansaf
Kabsa :: Saudi Arabia :: Kabsa
Luqaimat :: United Arab Emirates :: Luqaimat
Kibbeh :: Lebanon :: Kibbeh
Tabbouleh :: Lebanon :: Tabbouleh
Mandi (food) :: Yemen :: Mandi
Khachapuri :: Georgia :: Khachapuri
Plov :: Uzbekistan :: Plov
Butter chicken :: India :: Butter chicken
Masala dosa :: India :: Masala dosa
Nihari :: Pakistan :: Nihari
Döner kebab :: Turkey :: Döner kebab
Iskender kebap :: Turkey :: İskender kebap
Peking duck :: China :: Peking duck
Xiaolongbao :: China :: Xiaolongbao
Nasi goreng :: Indonesia :: Nasi goreng
Rendang :: Indonesia :: Rendang
Nasi lemak :: Malaysia :: Nasi lemak
Hainanese chicken rice :: Singapore :: Hainanese chicken rice
Adobo :: Philippines :: Adobo
Hamburger :: United States :: Hamburger
Clam chowder :: United States :: Clam chowder
Wiener schnitzel :: Austria :: Wiener schnitzel
Bratwurst :: Germany :: Bratwurst
Cheese fondue :: Switzerland :: Cheese fondue
Rösti :: Switzerland :: Rösti
Stroopwafel :: Netherlands :: Stroopwafel
Belgian waffle :: Belgium :: Belgian waffle
Smørrebrød :: Denmark :: Smørrebrød
Swedish meatballs :: Sweden :: Swedish meatballs
Pastel de nata :: Portugal :: Pastel de nata
Irish stew :: Ireland :: Irish stew
Pelmeni :: Russia :: Pelmeni
Beef Stroganoff :: Russia :: Beef Stroganoff
Bandeja paisa :: Colombia :: Bandeja paisa
Arepa :: Venezuela :: Arepa
Jerk (cooking) :: Jamaica :: Jerk chicken
Lamington :: Australia :: Lamington
Jollof rice :: Nigeria :: Jollof rice
Ugali :: Kenya :: Ugali
Couscous :: Algeria :: Couscous
Pupusa :: El Salvador :: Pupusa
Gallo pinto :: Costa Rica :: Gallo pinto
`;

// ---------- GUESS WHO ----------
// Wikipedia article :: name to say
WAEW_DATA.celebs = `
Taylor Swift :: Taylor Swift
Beyoncé :: Beyoncé
Rihanna :: Rihanna
Drake (musician) :: Drake
Dwayne Johnson :: The Rock
Zendaya :: Zendaya
Tom Holland :: Tom Holland
Kim Kardashian :: Kim Kardashian
Kylie Jenner :: Kylie Jenner
Kendall Jenner :: Kendall Jenner
Elon Musk :: Elon Musk
MrBeast :: MrBeast
Ed Sheeran :: Ed Sheeran
Billie Eilish :: Billie Eilish
Bad Bunny :: Bad Bunny
The Weeknd :: The Weeknd
Selena Gomez :: Selena Gomez
Ariana Grande :: Ariana Grande
Justin Bieber :: Justin Bieber
Kanye West :: Kanye West
Will Smith :: Will Smith
Leonardo DiCaprio :: Leonardo DiCaprio
Brad Pitt :: Brad Pitt
Jennifer Lopez :: Jennifer Lopez
Shakira :: Shakira
Lady Gaga :: Lady Gaga
Keanu Reeves :: Keanu Reeves
Tom Cruise :: Tom Cruise
Johnny Depp :: Johnny Depp
Margot Robbie :: Margot Robbie
Ryan Reynolds :: Ryan Reynolds
Ryan Gosling :: Ryan Gosling
Timothée Chalamet :: Timothée Chalamet
Jason Momoa :: Jason Momoa
Chris Hemsworth :: Chris Hemsworth
Robert Downey Jr. :: Robert Downey Jr.
Scarlett Johansson :: Scarlett Johansson
Emma Watson :: Emma Watson
Daniel Radcliffe :: Daniel Radcliffe
Oprah Winfrey :: Oprah Winfrey
Mark Zuckerberg :: Mark Zuckerberg
Bill Gates :: Bill Gates
Jeff Bezos :: Jeff Bezos
Snoop Dogg :: Snoop Dogg
Eminem :: Eminem
Post Malone :: Post Malone
Dua Lipa :: Dua Lipa
Harry Styles :: Harry Styles
Adele :: Adele
Bruno Mars :: Bruno Mars
Travis Scott :: Travis Scott
Gigi Hadid :: Gigi Hadid
Bella Hadid :: Bella Hadid
Usain Bolt :: Usain Bolt
Serena Williams :: Serena Williams
LeBron James :: LeBron James
Michael Jordan :: Michael Jordan
Conor McGregor :: Conor McGregor
Khabib Nurmagomedov :: Khabib Nurmagomedov
Lewis Hamilton :: Lewis Hamilton
Mike Tyson :: Mike Tyson
Jackie Chan :: Jackie Chan
Shah Rukh Khan :: Shah Rukh Khan
Priyanka Chopra :: Priyanka Chopra
Salman Khan :: Salman Khan
Gordon Ramsay :: Gordon Ramsay
Rowan Atkinson :: Rowan Atkinson (Mr. Bean)
Jim Carrey :: Jim Carrey
Adam Sandler :: Adam Sandler
Kevin Hart :: Kevin Hart
Vin Diesel :: Vin Diesel
Jason Statham :: Jason Statham
Morgan Freeman :: Morgan Freeman
Samuel L. Jackson :: Samuel L. Jackson
Denzel Washington :: Denzel Washington
Angelina Jolie :: Angelina Jolie
Jennifer Aniston :: Jennifer Aniston
Nicki Minaj :: Nicki Minaj
Cardi B :: Cardi B
Doja Cat :: Doja Cat
Olivia Rodrigo :: Olivia Rodrigo
Sabrina Carpenter :: Sabrina Carpenter
Pedro Pascal :: Pedro Pascal
Cillian Murphy :: Cillian Murphy
Henry Cavill :: Henry Cavill
Tom Hardy :: Tom Hardy
Anne Hathaway :: Anne Hathaway
Hugh Jackman :: Hugh Jackman
Zac Efron :: Zac Efron
Pharrell Williams :: Pharrell Williams
Jay-Z :: Jay-Z
Rami Malek :: Rami Malek
Mena Massoud :: Mena Massoud
Ramy Youssef :: Ramy Youssef
Khaby Lame :: Khaby Lame
IShowSpeed :: IShowSpeed
KSI :: KSI
Logan Paul :: Logan Paul
Jake Paul :: Jake Paul
Barack Obama :: Barack Obama
Charles III :: King Charles
`;
WAEW_DATA.arabStars = `
Amr Diab :: Amr Diab
Nancy Ajram :: Nancy Ajram
Haifa Wehbe :: Haifa Wehbe
Elissa (singer) :: Elissa
Hussain Al Jassmi :: Hussain Al Jassmi
Assala Nasri :: Assala
Mohamed Ramadan (actor) :: Mohamed Ramadan
Adel Emam :: Adel Emam
Ahmed Helmy :: Ahmed Helmy
Tamer Hosny :: Tamer Hosny
Mohammed Assaf :: Mohammed Assaf
Kadim Al Sahir :: Kadim Al Sahir
Fairuz :: Fairuz
Myriam Fares :: Myriam Fares
Ragheb Alama :: Ragheb Alama
Wael Kfoury :: Wael Kfoury
Saad Lamjarred :: Saad Lamjarred
Balqees Fathi :: Balqees
Yasmine Sabri :: Yasmine Sabri
Mohamed Hamaki :: Mohamed Hamaki
Mohamed Mounir :: Mohamed Mounir
Rashed Al-Majed :: Rashed Al Majed
Abdul Majeed Abdullah :: Abdul Majeed Abdullah
Ahmed Saad (singer) :: Ahmed Saad
Mohamed Salah :: Mohamed Salah
Riyad Mahrez :: Riyad Mahrez
Achraf Hakimi :: Achraf Hakimi
Yassine Bounou :: Bono (Yassine Bounou)
Omar Abdulrahman :: Omar Abdulrahman
Salem Al-Dawsari :: Salem Al-Dawsari
`;
WAEW_DATA.footballers = `
Lionel Messi :: Lionel Messi
Cristiano Ronaldo :: Cristiano Ronaldo
Neymar :: Neymar
Kylian Mbappé :: Kylian Mbappé
Erling Haaland :: Erling Haaland
Mohamed Salah :: Mohamed Salah
Karim Benzema :: Karim Benzema
Luka Modrić :: Luka Modrić
Kevin De Bruyne :: Kevin De Bruyne
Robert Lewandowski :: Robert Lewandowski
Vinícius Júnior :: Vinícius Júnior
Jude Bellingham :: Jude Bellingham
Harry Kane :: Harry Kane
Bukayo Saka :: Bukayo Saka
Lamine Yamal :: Lamine Yamal
Pedri :: Pedri
Son Heung-min :: Son Heung-min
Virgil van Dijk :: Virgil van Dijk
Sergio Ramos :: Sergio Ramos
Zlatan Ibrahimović :: Zlatan Ibrahimović
Paul Pogba :: Paul Pogba
Antoine Griezmann :: Antoine Griezmann
Luis Suárez :: Luis Suárez
Marcus Rashford :: Marcus Rashford
Phil Foden :: Phil Foden
Riyad Mahrez :: Riyad Mahrez
Achraf Hakimi :: Achraf Hakimi
Sadio Mané :: Sadio Mané
Ronaldinho :: Ronaldinho
Zinedine Zidane :: Zinedine Zidane
David Beckham :: David Beckham
Thierry Henry :: Thierry Henry
Kaká :: Kaká
Wayne Rooney :: Wayne Rooney
Andrea Pirlo :: Andrea Pirlo
Gianluigi Buffon :: Gianluigi Buffon
Manuel Neuer :: Manuel Neuer
Toni Kroos :: Toni Kroos
Thibaut Courtois :: Thibaut Courtois
Alisson Becker :: Alisson
Federico Valverde :: Federico Valverde
Rodri (footballer, born 1996) :: Rodri
Jamal Musiala :: Jamal Musiala
Florian Wirtz :: Florian Wirtz
Cole Palmer :: Cole Palmer
Martin Ødegaard :: Martin Ødegaard
Bruno Fernandes :: Bruno Fernandes
Casemiro :: Casemiro
Mesut Özil :: Mesut Özil
Gareth Bale :: Gareth Bale
Carles Puyol :: Carles Puyol
Andrés Iniesta :: Andrés Iniesta
Xavi :: Xavi
Ronaldo (Brazilian footballer) :: Ronaldo Nazário
Pelé :: Pelé
Diego Maradona :: Diego Maradona
Yassine Bounou :: Bono
Hakim Ziyech :: Hakim Ziyech
Salem Al-Dawsari :: Salem Al-Dawsari
Omar Abdulrahman :: Omar Abdulrahman
Jack Grealish :: Jack Grealish
Marouane Fellaini :: Marouane Fellaini
David Luiz :: David Luiz
Carlos Valderrama :: Carlos Valderrama
Paul Scholes :: Paul Scholes
Mario Balotelli :: Mario Balotelli
Raphinha :: Raphinha
Antony (footballer, born 2000) :: Antony
Jules Koundé :: Jules Koundé
Dominik Szoboszlai :: Dominik Szoboszlai
`;

// ---------- GUESS THE MOVIE (emoji clues) ----------
// emoji clue :: movie
WAEW_DATA.movieEmoji = `
🦁👑 :: The Lion King
🚢🧊💔 :: Titanic
🕷️🧑 :: Spider-Man
🧙‍♂️💍🌋 :: The Lord of the Rings
👻🚫🔫 :: Ghostbusters
🦖🏝️🧬 :: Jurassic Park
🐠🔍 :: Finding Nemo
❄️👸⛄ :: Frozen
🏠🎈👴 :: Up
🧸🤠🚀 :: Toy Story
🦈🏊‍♂️😱 :: Jaws
🧪🧪🚗⏰ :: Back to the Future
🤖❤️🌱 :: WALL-E
🐀👨‍🍳🇫🇷 :: Ratatouille
👽📞🏠 :: E.T. the Extra-Terrestrial
💊🕶️🐇 :: The Matrix
🦇🃏 :: The Dark Knight
🧞‍♂️🪔🐒 :: Aladdin
🐉🔥🐲 :: How to Train Your Dragon
🏴‍☠️💀🦜 :: Pirates of the Caribbean
⚡👓🧹 :: Harry Potter
🍫🏭🎫 :: Charlie and the Chocolate Factory
👸🐸💋 :: The Princess and the Frog
🌊🌺🐔 :: Moana
🐼🥋 :: Kung Fu Panda
💚👹🧅 :: Shrek
🚀🌽🕳️⏳ :: Interstellar
🎈🤡 :: It
🏃‍♂️🍫🍤 :: Forrest Gump
🦍🏙️ :: King Kong
👨‍👩‍👧‍👦🦸 :: The Incredibles
🐭🏰✨ :: Cinderella
🌹🐻👸 :: Beauty and the Beast
🐒🐯🐻📖 :: The Jungle Book
🦸‍♂️🦸‍♀️💎🫰 :: Avengers: Infinity War
🐟🐟🔁🧠 :: Finding Dory
🎤🐨 :: Sing
🍝🐶❤️🐶 :: Lady and the Tramp
💇‍♀️🗼🏰 :: Tangled
🕺🪩🌃 :: Saturday Night Fever
🔪🚿🏨 :: Psycho
🎩🐇✨🧪🏭 :: Wonka
🏎️⚡🏆 :: Cars
👧🐉🍜🏛️ :: Spirited Away
😊😢😡😱🤢 :: Inside Out
🍔👑 :: Coming to America
🦸‍♂️🔨⚡ :: Thor
🛡️⭐🇺🇸 :: Captain America
🧜‍♀️🦀🔱 :: The Little Mermaid
💀🎸🌼🇲🇽 :: Coco
🐒👑🌴🦍 :: Kong: Skull Island
🏜️🪐🐛 :: Dune
👠💗⚖️ :: Legally Blonde
🧠🎓👦🏏 :: 3 Idiots
🏃‍♂️🌽🧟 :: Children of the Corn
👰‍♀️💀🎹 :: Corpse Bride
🐝🎬 :: Bee Movie
👨‍🚀🥔🔴 :: The Martian
🤵🍸🔫 :: James Bond
🚗💨👨‍👨‍👦 :: Fast & Furious
💗🌸👱‍♀️🏠 :: Barbie
💣☢️👨‍🔬 :: Oppenheimer
🃏😂🪜 :: Joker
🎅🏠👦🪤 :: Home Alone
🐧🐧🕺 :: Happy Feet
🦊🐰🚓 :: Zootopia
🐌🏎️ :: Turbo
🧛‍♂️🏨🎉 :: Hotel Transylvania
💛💛👓🍌 :: Despicable Me
🌍🐒⚠️ :: Planet of the Apes
🥊🇺🇸🇷🇺 :: Rocky IV
🧔‍♂️🏝️🏐 :: Cast Away
`;

// ---------- QUESTION / TORTURE CHALLENGE (trivia) ----------
// question :: answer
WAEW_DATA.trivia = `
What is the capital of Australia? :: Canberra
How many legs does a spider have? :: 8
What is the tallest building in the world? :: Burj Khalifa
Which planet is known as the Red Planet? :: Mars
How many players does a football team have on the pitch? :: 11
What is the largest ocean on Earth? :: The Pacific Ocean
How many continents are there? :: 7
What is the capital of Canada? :: Ottawa
Which country gifted the Statue of Liberty to the USA? :: France
What is the chemical symbol for gold? :: Au
How many minutes are in a day? :: 1,440
What is the smallest country in the world? :: Vatican City
What year did the UAE become a country? :: 1971
How many emirates make up the UAE? :: 7
What is the capital of the UAE? :: Abu Dhabi
Which animal is the fastest on land? :: The cheetah
How many hearts does an octopus have? :: 3
What is the hardest natural substance? :: Diamond
What is the longest river in Africa? :: The Nile
Who painted the Mona Lisa? :: Leonardo da Vinci
How many sides does a hexagon have? :: 6
What gas do plants absorb from the air? :: Carbon dioxide
What is the capital of Japan? :: Tokyo
How many bones are in the adult human body? :: 206
What is the largest planet in our solar system? :: Jupiter
Which country has won the most FIFA World Cups? :: Brazil (5)
Who won the 2022 FIFA World Cup? :: Argentina
In which country was the 2022 World Cup held? :: Qatar
What is the currency of the UK? :: The pound sterling
What is the currency of Japan? :: The yen
How many days are in a leap year? :: 366
What is the boiling point of water in Celsius? :: 100°C
What is the main ingredient in guacamole? :: Avocado
Which language has the most native speakers? :: Mandarin Chinese
What is the largest desert in the world? :: Antarctica (the largest hot desert is the Sahara)
What do bees make? :: Honey
How many strings does a standard guitar have? :: 6
What colour do you get mixing blue and yellow? :: Green
What is 12 × 12? :: 144
What is 15% of 200? :: 30
What is the square root of 81? :: 9
Which planet has the most famous rings? :: Saturn
What is the capital of Egypt? :: Cairo
What is the capital of Turkey? :: Ankara
What is the capital of Brazil? :: Brasília
Which ocean lies between Africa and Australia? :: The Indian Ocean
How many teeth does an adult human usually have? :: 32
What is the national animal of Scotland? :: The unicorn
What is the largest mammal in the world? :: The blue whale
Which fruit has its seeds on the outside? :: Strawberry
In which city is the Eiffel Tower? :: Paris
In which city is the Colosseum? :: Rome
Which company makes the iPhone? :: Apple
What does "www" stand for? :: World Wide Web
Who wrote Romeo and Juliet? :: William Shakespeare
How many hours are in a week? :: 168
What is frozen water called? :: Ice
What is the most spoken language in Brazil? :: Portuguese
How many players are on a basketball team on court? :: 5
How long is a marathon in kilometres? :: About 42.2 km
What is the opposite of "north-east"? :: South-west
Which metal is liquid at room temperature? :: Mercury
How many zeros are in one million? :: 6
What is the capital of Saudi Arabia? :: Riyadh
What is the capital of Qatar? :: Doha
Which shape has three sides? :: A triangle
Which animal is known as the ship of the desert? :: The camel
What is the name of Dubai's man-made palm-shaped island? :: Palm Jumeirah
What is the national bird of the UAE? :: The falcon
What do you call a baby kangaroo? :: A joey
What do you call a group of lions? :: A pride
Which organ pumps blood around the body? :: The heart
What is H2O? :: Water
How many weeks are in a year? :: 52
In which sport would you perform a slam dunk? :: Basketball
In which sport is the term "love" used for zero? :: Tennis
How many rings are on the Olympic flag? :: 5
What is the capital of Italy? :: Rome
What is the capital of Spain? :: Madrid
What is the capital of Germany? :: Berlin
What is the capital of South Korea? :: Seoul
What is the capital of Morocco? :: Rabat
`;

// ---------- HOT TAKES ----------
WAEW_DATA.hotTakes = `
Pineapple belongs on pizza.
Breakfast is the most overrated meal of the day.
Cereal is a soup.
Messi is better than Ronaldo.
Ronaldo is better than Messi.
Cats are better than dogs.
Summer in Dubai is actually fine.
Brunch is just an excuse to day drink juice.
Voice notes longer than 1 minute should be illegal.
Reply-all emails should be banned.
Texting "k" is the rudest thing you can do.
Ketchup on fries is overrated.
Shawarma is better than burgers.
Karak is better than coffee.
Malls are better than beaches.
Read receipts should be on for everyone.
Tipping should be optional.
Socks with sandals are fine.
The Lion King remake was better than the original.
Sequels are always worse.
Reality TV is the best TV.
Influencers have real jobs.
You should split the bill exactly, every time.
Being late is a personality trait, not a flaw.
Netflix had better shows 10 years ago.
Gym selfies should be banned.
The best part of the burger is the bun.
Chocolate ice cream is better than vanilla.
iPhone is better than Android.
Android is better than iPhone.
Mornings are better than nights.
Airport food is actually good.
Window seat is better than aisle.
Sleeping with socks on is the only way.
Hummus is overrated.
The middle child is always the favourite.
Long distance relationships never work.
Nobody actually likes jazz.
Cooking at home is overrated.
Every group chat has one person who ruins it.
Fast food is better than fine dining.
Weddings are too long.
TikTok is better than Instagram.
Podcasts are just people talking.
Superhero movies should stop.
Football is the most boring sport to watch.
Cricket is better than football.
Rain is the best weather.
Spicy food is just pain.
Tea is better than coffee.
Pancakes are better than waffles.
Everyone should have to work in customer service once.
Video games are a sport.
Rich people shouldn't post their money.
It's okay to re-gift a present.
Sushi is overrated.
Bread is the best food ever invented.
Watching movies at home is better than the cinema.
People who clap when the plane lands are right.
Ice in drinks ruins them.
Birthdays after 25 don't matter.
You should never text your ex.
Eating cereal for dinner is valid.
Expensive perfume isn't worth it.
Mayonnaise is the best condiment.
Dubai Metro is the best way to get around.
Couples shouldn't share social media accounts.
Sneakers can be worn with suits.
Online shopping is better than going to stores.
Vacations are more tiring than work.
`;

// ---------- WOULD YOU RATHER ----------
WAEW_DATA.wyr = `
Would you rather never use social media again or never watch another movie?
Would you rather be famous but broke or rich but nobody knows you?
Would you rather live in Dubai summer forever or Dubai winter with no AC?
Would you rather always be 10 minutes late or always 2 hours early?
Would you rather have no phone for a month or no friends for a month?
Would you rather only eat shawarma forever or never eat it again?
Would you rather read minds or be invisible?
Would you rather fight 1 horse-sized duck or 100 duck-sized horses?
Would you rather lose your phone or your wallet?
Would you rather sing everything you say or dance everywhere you walk?
Would you rather be the funniest person in the room or the smartest?
Would you rather have unlimited flights or unlimited food?
Would you rather know when you'll die or how you'll die?
Would you rather go back in time or into the future?
Would you rather live without music or without TV?
Would you rather have your search history leaked or your camera roll leaked?
Would you rather be stuck in a lift with your boss or your ex?
Would you rather only whisper or only shout?
Would you rather have a rewind button or a pause button for your life?
Would you rather never sleep or never eat?
Would you rather be a famous YouTuber or a famous actor?
Would you rather have a personal chef or a personal driver?
Would you rather give up coffee or give up dessert?
Would you rather live on a boat or in a treehouse?
Would you rather have hands for feet or feet for hands?
Would you rather sneeze every time you laugh or laugh every time you sneeze?
Would you rather speak every language or play every instrument?
Would you rather always have wet socks or always have a small rock in your shoe?
Would you rather be a kid again for a year or skip to retirement?
Would you rather win the lottery or live twice as long?
Would you rather have a pet dragon or a pet unicorn?
Would you rather post your last text on Instagram or read it out loud?
Would you rather eat a spoonful of hot sauce or a spoonful of mayo?
Would you rather go viral for something embarrassing or never go viral?
Would you rather have free Wi-Fi everywhere or free coffee everywhere?
Would you rather be able to fly or teleport?
Would you rather always smell like garlic or always smell like a wet dog?
Would you rather have 1 best friend or 100 normal friends?
Would you rather never be able to use emojis or never use voice notes?
Would you rather live without the internet or without air conditioning?
Would you rather be the best player on a losing team or the worst on a winning team?
Would you rather always say what you're thinking or never speak again?
Would you rather have to wear a suit every day or pyjamas every day?
Would you rather have your mum or your boss follow you on TikTok?
Would you rather have a rewind of 10 seconds or see 10 seconds into the future?
Would you rather eat only sweet food or only salty food?
Would you rather be stuck on a desert island alone or with someone annoying?
Would you rather be able to talk to animals or speak to plants?
Would you rather lose all your photos or all your contacts?
Would you rather be 3 feet taller or 3 feet shorter?
`;

// ---------- PITCH BATTLE / STUPID PITCH ----------
WAEW_DATA.pitch = `
A fork with only one prong
Sunglasses for your dog
A toaster that also sends emails
Invisible shoes
A pillow that screams when you oversleep
A water bottle that judges how little you drink
A sandwich subscription for cats
A phone case made of bread
Glow-in-the-dark toothpaste
An umbrella for Dubai summer (that blocks heat, not rain)
A smart fridge that refuses to open after midnight
Left-handed scissors for right-handed people
A car air freshener that smells like a new phone
A shower that plays your ex's favourite song
Shawarma-scented candles
A treadmill desk for your car
A bed that makes itself when you leave
A hoodie with a built-in pillow
A spoon that measures calories and shames you
A chair that makes you stand up every 20 minutes
A wristwatch with no numbers
Bottled Dubai air
A mirror that only gives compliments
Socks that never go missing
A dating app for camels
A notebook that deletes what you write after 24 hours
A doorbell that asks visitors 3 questions first
A gym membership for your mum
A pen that only writes lies
A remote control for your little brother
A hat with a built-in fan and a karak dispenser
An alarm clock that runs away from you
A frying pan with a built-in speaker
Self-heating sandals
An app that tells you who stopped following you in real time
A selfie stick for your feet
A toothbrush that tells you gossip
Noise-cancelling earmuffs for parties
A business card that is also a cracker
A kettle that only boils water when you say please
A laptop sticker that makes it go faster
Edible phone chargers
A backpack with a fridge
A car horn that says "after you" politely
A gym towel that cheers when you sweat
Instant karak powder in a toothpaste tube
A sofa that turns into a bed that turns into a sofa
Pre-chewed gum
A candle that smells like your grandma's house
A GPS for finding your car in Dubai Mall parking
A mug that keeps coffee at exactly lukewarm
Shoes that make every step sound like heels
Self-peeling bananas
A keyboard with only one key
A hairbrush with built-in Bluetooth
Pet rock 2.0 (now with Wi-Fi)
Glasses that make everyone look like your boss
A tent for your desk
A smart mattress that posts your sleep score online
Inflatable furniture for your car
`;

// ---------- ROAST BATTLE PROMPTS ----------
WAEW_DATA.roast = `
Roast their outfit today.
Roast their phone wallpaper.
Roast their music taste.
Roast their last Instagram post.
Roast their driving.
Roast how they text.
Roast their haircut.
Roast their shoes.
Roast their dating life.
Roast their cooking.
Roast their dance moves.
Roast their laugh.
Roast their gym routine.
Roast their go-to coffee order.
Roast their TikTok For You page.
Roast their handwriting.
Roast their screen time.
Roast how they act at weddings.
Roast their sunglasses.
Roast them as if they were a car.
Roast them as if they were a restaurant review.
Roast them like a LinkedIn post.
Roast their worst habit.
Roast their bio.
Roast how they act in group chats.
`;
