# Telegram Animated Emoji

This directory contains the 73 standard [Telegram emoji reactions](https://core.telegram.org/bots/api#reactiontypeemoji).
The artwork is from Telegram’s [Animated Emoji sticker set](https://core.telegram.org/api/animated-emojis),
mirrored by [Telemoji](https://github.com/saeedtahmtan/telemoji/tree/4f45fca016c71de9d2a9e15c07ae1fe3d8327a28/tgs/animated).
These animations show the emoji itself. Telegram’s separate full-screen effects and reaction picker transitions are outside the scope of the report.

Each file is an unmodified gzipped TGS from the mirror’s first variant. For example, `2764-200d-1f525.tgs`
corresponds to `U+2764_U+200D_U+1F525_1.tgs`. The build derives the emoji from the Unicode code points in the filename.
Keep joiners. Drop presentation selectors. When updating this set, check the hashes below and the list in `tests/reactions.test.cjs`.

The app embeds these files and the [Lottie Web 5.13.0 light canvas player](https://github.com/airbnb/lottie-web/blob/bede03d25d232826e0c9dca1733d542d8a7754fb/build/player/lottie_light_canvas.min.js)
([MIT license](../vendor/lottie-web.LICENSE)). Only the trusted, bundled animations are passed to the player.
Custom reactions use separate local media from the user’s export.

| Reaction | Local file | SHA-256 of original TGS |
| --- | --- | --- |
| ❤ | [2764.tgs](2764.tgs) | `4b77f33d032429b6734ad8f9a9dc431c84149eb0d1efd07260962fbbec53f6fb` |
| 👍 | [1f44d.tgs](1f44d.tgs) | `50316904646ba286a2f8f2191fd31c39947780128e7fc4870d355c396469703b` |
| 👎 | [1f44e.tgs](1f44e.tgs) | `90c4ed046ea8c6a2ee19aa0b12fa7113b18b6d3309ce0d6c7e1867c93d819b3d` |
| 🔥 | [1f525.tgs](1f525.tgs) | `59e6f1788ea259b01a21e6484b1293a50645c8e4a97abace7cf06194267f4f4e` |
| 🥰 | [1f970.tgs](1f970.tgs) | `9ef916330dff5b2ac6a72d32c58e32489f6c3e3b7b97ed75d5a0a2dfc172c04b` |
| 👏 | [1f44f.tgs](1f44f.tgs) | `50439d8025ad42881be4c28877064ff1eaf1be9432c3838d6cd2b6e3cf556707` |
| 😁 | [1f601.tgs](1f601.tgs) | `e519cb8438b98583e832db2027a14dc533329d1df250ec9b71eb6b88761de4f5` |
| 🤔 | [1f914.tgs](1f914.tgs) | `3b3fb4637da0726016f2b397da3409094b514df6d8121388fbe472911b889750` |
| 🤯 | [1f92f.tgs](1f92f.tgs) | `4ea44fdcea337f089099b24c9af8e09a03105e48b65b4e2c570d17ccc94a53cd` |
| 😱 | [1f631.tgs](1f631.tgs) | `c5a5d7fa931843653ab2b097907b82648275a9bf1d30d08550beeb89dc46c2ce` |
| 🤬 | [1f92c.tgs](1f92c.tgs) | `dab9ef85eb94bd2c0154c3e66ed1abe4d7f7c52db9077772748099c9ce3b0053` |
| 😢 | [1f622.tgs](1f622.tgs) | `165628a6f5d9380601d4459c4f7f2ba83d990b5b708303ed2f525c75e5684b38` |
| 🎉 | [1f389.tgs](1f389.tgs) | `bc5b17d266c7ab351e88ff2da9ab45add8f608ea85ea4ab4340bc4aa8fc7cd02` |
| 🤩 | [1f929.tgs](1f929.tgs) | `8e913e7806e88d261cfc70e3dddbd48cd7e0add9b35636ed026252b224d2289e` |
| 🤮 | [1f92e.tgs](1f92e.tgs) | `ec981ab7fc20e6c9ce68529e09dc7fb9042b062969844999dd18e7902abe653f` |
| 💩 | [1f4a9.tgs](1f4a9.tgs) | `22e73314eabadb21b188e06cc12d3061e7886f5bbc07486609cece9fa86ac566` |
| 🙏 | [1f64f.tgs](1f64f.tgs) | `e98c80726b59c00bbae89fcf0ba6162855101a43d6ecf73b49ac87786784b51c` |
| 👌 | [1f44c.tgs](1f44c.tgs) | `5c692a545e3a723981081c980bdaef4629e1809fb989a874cc0f46f0d8d1e3c3` |
| 🕊 | [1f54a.tgs](1f54a.tgs) | `388d8a8a208a539725acfd19e56a5618fa744980cad902f9105b35685916299b` |
| 🤡 | [1f921.tgs](1f921.tgs) | `df1cc2b7980216a9f05a0688f349697fc36bd9860ee5f6feb668d5934dc53e3a` |
| 🥱 | [1f971.tgs](1f971.tgs) | `0aef96c4844c004f9c6127d70576b5ca366830864a2cdd7fa7d809dac1990c84` |
| 🥴 | [1f974.tgs](1f974.tgs) | `a69d4881d1077e88945533e6e4c5e1f9884342791c074ba14c3ffd5ad56fc5a8` |
| 😍 | [1f60d.tgs](1f60d.tgs) | `85431aa4f0024353591773d8dd05bb6c8f76d88c99245e91d778515cc473809b` |
| 🐳 | [1f433.tgs](1f433.tgs) | `95d332da482aa988603a93315df847898f5f3f7b89222700f87ba3a79ccf46d2` |
| ❤‍🔥 | [2764-200d-1f525.tgs](2764-200d-1f525.tgs) | `def00f63c74cfaa1ad5cefe3c38f8e16a9762678d35533ecf047e7eed854eedc` |
| 🌚 | [1f31a.tgs](1f31a.tgs) | `8b155fe36c03e5bd7277d970cdd314e6563ac977cb152a1de5a4a970b210f52e` |
| 🌭 | [1f32d.tgs](1f32d.tgs) | `229a90e3653bed96e1fd26904b157ff405e733f6b9b3595278f2d3b74eeba148` |
| 💯 | [1f4af.tgs](1f4af.tgs) | `29fc2b6e6c243a1da9ed5b2e343828aa23cef8d55d022cf5105a7004fa3fdff5` |
| 🤣 | [1f923.tgs](1f923.tgs) | `f67dc31cf4254f87932de618bdb655b93292dc6a0605c8b1c8c94263ebfcb124` |
| ⚡ | [26a1.tgs](26a1.tgs) | `7f84df43ab22fc57000122a7d143a2fce054bb5dda138b3027ec3130da55821b` |
| 🍌 | [1f34c.tgs](1f34c.tgs) | `a34fdfe8512dced53e62114f351a2ff6a142a95c3f8504de7dd5242299aee48d` |
| 🏆 | [1f3c6.tgs](1f3c6.tgs) | `d078a783f29230c74f114a8622176d20d2e520b02d10211a72e018760db06ea9` |
| 💔 | [1f494.tgs](1f494.tgs) | `c0b8c4e844e9bc94318ea4281e90fd7754a8163398cb9297b3e161afef0f3afe` |
| 🤨 | [1f928.tgs](1f928.tgs) | `f2a02dd89f1f55ec06c2510921bba3bcdbc324325376ad6b9ae3bdc34b727853` |
| 😐 | [1f610.tgs](1f610.tgs) | `5184199b2ae577967032a9203a78b6ea9c66caac2f64252702734ce394e5e87c` |
| 🍓 | [1f353.tgs](1f353.tgs) | `ad46f3e9b10c41a2393415adcb2d06e1d88bd4a0af50940e4b1a2a6a3c1587c0` |
| 🍾 | [1f37e.tgs](1f37e.tgs) | `009f29a092cb642251077a394a7d4b5714fe4fd149722ff5346358ca70bed097` |
| 💋 | [1f48b.tgs](1f48b.tgs) | `b036044c66480ede1b280025c2295eb2d7e84a8d9965642cb2045ed15509113f` |
| 🖕 | [1f595.tgs](1f595.tgs) | `7700dec47dcfe81ac90c2188445109b414182ec05039367e83e9ca95117d5db7` |
| 😈 | [1f608.tgs](1f608.tgs) | `9c263f23e4054ee3403374808824806428bbbb7e7305bc7913e81fe530374349` |
| 😴 | [1f634.tgs](1f634.tgs) | `d2ca72595c67a1dc45c89936f7807b90c0be435a346b6a34090c242d21fa29d2` |
| 😭 | [1f62d.tgs](1f62d.tgs) | `0797f252bb5446d1946748aefe8331ae357ccf8e742a45aa38f856b2a8a9b4be` |
| 🤓 | [1f913.tgs](1f913.tgs) | `b73dc97501dd84176886213887bbfbf2e49611427557db4c3acc0ad80b29bc72` |
| 👻 | [1f47b.tgs](1f47b.tgs) | `6cab4928857eb4b6ba943460e3aa53ad650b100932cc709925d8524082742ded` |
| 👨‍💻 | [1f468-200d-1f4bb.tgs](1f468-200d-1f4bb.tgs) | `0e97f815a349ef22b36b18638fc6aae1ce79ac84e7c4875fb440ecb5ce089866` |
| 👀 | [1f440.tgs](1f440.tgs) | `55cd70a469c10a8bd2062de0dc3ad36e322d209ac0d628d298baa8cb75e68198` |
| 🎃 | [1f383.tgs](1f383.tgs) | `53ed355b69d57a7981017079a8b3f6f8c9aadeb511f6d0676a1d85629a0ed550` |
| 🙈 | [1f648.tgs](1f648.tgs) | `795af93c9b6a030330e0ee8d7298fcd3897cac0fa744b4f5e162d33d1f1634e0` |
| 😇 | [1f607.tgs](1f607.tgs) | `65c7e0f016bce4a4c469c353ed1bffc27914a702801d17ad81bf37cc900e3809` |
| 😨 | [1f628.tgs](1f628.tgs) | `01fd9a011f651f5875e0e7ab955d2962cb0981646d58b6c1dded946ca11ebd10` |
| 🤝 | [1f91d.tgs](1f91d.tgs) | `4aa11c5825f2315c03442fb045fa290689be24b31097d621cf7ab29e141c1b0c` |
| ✍ | [270d.tgs](270d.tgs) | `655976b747655d0fddf9d2aa60acf885128ad42a6e09170d9529ad3cfe01d8b0` |
| 🤗 | [1f917.tgs](1f917.tgs) | `9f1cf09f8bbd88f4c7ee8680192dc2f75d34f0a8a9548950cf7f79970283ebfd` |
| 🫡 | [1fae1.tgs](1fae1.tgs) | `d98e1123205523b822485644275ee9085ca78d25de11e45c75ec205b82cfabbe` |
| 🎅 | [1f385.tgs](1f385.tgs) | `2fc438fc797d5c1bd0336183fe6458e13529d8e2f50f4b369bcca434dfc64865` |
| 🎄 | [1f384.tgs](1f384.tgs) | `7eceb8c5d6cc4cbca067c8bce244d4dda7a61e3cd524af6dbfd02a96f0b167bc` |
| ☃ | [2603.tgs](2603.tgs) | `94a4d68cfb0deb13a16f2eed4a84d5fc928ff2cd556cc89d653df39346d55d33` |
| 💅 | [1f485.tgs](1f485.tgs) | `e6c4f80c540f849d27c7a97241aeb2f21de164ac5f5ea1f132f831501b62aadf` |
| 🤪 | [1f92a.tgs](1f92a.tgs) | `1e66a11ede95ebc6fb1b11d0f9930a3d0b367a3ac12b1383601e71feea42f8c6` |
| 🗿 | [1f5ff.tgs](1f5ff.tgs) | `27257c56755055e68186a7570e2f3035e7793b41223487671f12e70f799e459b` |
| 🆒 | [1f192.tgs](1f192.tgs) | `df41978a4cc6fafa13fbea1fc065cee5074b9412181313a27ac0a50ad2262dbb` |
| 💘 | [1f498.tgs](1f498.tgs) | `41db5f192116bc66c2d70c260c111b652088df9306f5e5a21f1b4d868b3bb6a7` |
| 🙉 | [1f649.tgs](1f649.tgs) | `2008278ffd759613b20a7cfbace36dd3851cebe1f4a03c7ecaaf1d1c47d8ccc8` |
| 🦄 | [1f984.tgs](1f984.tgs) | `3fb18307d6b3fc0678855e49b5cecebd3251a75d300c2fd6706628eba316edf2` |
| 😘 | [1f618.tgs](1f618.tgs) | `dbfc924f111c3ec88739c5cf139933c500afff26b9e89adf2f61c12f608c7d7e` |
| 💊 | [1f48a.tgs](1f48a.tgs) | `c7c6b14a35cc2f0cc9de4f5e319b6b16b6745b05257a7fe93d5d38729eb8e5f3` |
| 🙊 | [1f64a.tgs](1f64a.tgs) | `2f25ee87841b99320bac2ba5ba4f72457e86ae162cfa0fea0a0fb3397098184a` |
| 😎 | [1f60e.tgs](1f60e.tgs) | `a755cf5750cda26e2304a7a851f19b2de5c943d9b5e0f77dfa17c667e589a335` |
| 👾 | [1f47e.tgs](1f47e.tgs) | `7e6cee81f256278ff1bef2612e6ecece922d835ce5fe858ca66eb98b448c26a0` |
| 🤷‍♂ | [1f937-200d-2642.tgs](1f937-200d-2642.tgs) | `a604c208555072f5b3d0f5cf88806561e52fd1908e73d3266c1bdbdbdad2e0de` |
| 🤷 | [1f937.tgs](1f937.tgs) | `8181c1278648936864d2b672bc57c2791c712b97716b4d33b6e86ee1993ce386` |
| 🤷‍♀ | [1f937-200d-2640.tgs](1f937-200d-2640.tgs) | `186b865ffd5f25f14cdbf9f93c737f6c9a8e4c797c208030d207b66ac9296c02` |
| 😡 | [1f621.tgs](1f621.tgs) | `b15e21a48ac70f0d64af251ba3a1be31254de35cc985ed6addc501d0e6b284e1` |
