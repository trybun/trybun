# Changelog

## [0.5.0](https://github.com/trybun/trybun/compare/v0.4.0...v0.5.0) (2026-12-18)


### Added

* add attachments (S1-08) ([#244](https://github.com/trybun/trybun/issues/244)) ([05c15ea](https://github.com/trybun/trybun/commit/05c15eaa37fd6bcc956ba206ec2220b10c18ed48))
* add comments and internal notes (S1-12) ([#260](https://github.com/trybun/trybun/issues/260)) ([43c1ad9](https://github.com/trybun/trybun/commit/43c1ad994a1a4b71a4ce2393287584f921486886))
* add the team list view (S1-13) ([#270](https://github.com/trybun/trybun/issues/270)) ([90c27c4](https://github.com/trybun/trybun/commit/90c27c4022b664e63a43815aed8081f80353d706))
* add ticket visibility and sharing requests (S1-11) ([#257](https://github.com/trybun/trybun/issues/257)) ([6c5d925](https://github.com/trybun/trybun/commit/6c5d92513e3cc8a734794247930c0809b828987d))
* **agents:** add a per-user rate-limit override for manual QA in the test environment ([#426](https://github.com/trybun/trybun/issues/426)) ([#482](https://github.com/trybun/trybun/issues/482)) ([984b145](https://github.com/trybun/trybun/commit/984b145a88e12c94ffaf2f1f57ff5b299ab54a81))
* **agents:** add QA page records for a second page of the lists ([#440](https://github.com/trybun/trybun/issues/440)) ([#441](https://github.com/trybun/trybun/issues/441)) ([7db2bfe](https://github.com/trybun/trybun/commit/7db2bfe935b2540a7a7b5c46fc67643b2f803fc8))
* **agents:** start the QA test environment in the foreground for cezar Preview ([#383](https://github.com/trybun/trybun/issues/383)) ([#417](https://github.com/trybun/trybun/issues/417)) ([964a2a4](https://github.com/trybun/trybun/commit/964a2a4e1a6cb221277be9a3a1c0beec39c2b61d))
* **brand:** recolour the mark and the app icons in Deep Teal and Gold ([#577](https://github.com/trybun/trybun/issues/577)) ([1905470](https://github.com/trybun/trybun/commit/19054707990c76894f0b76971666223e4effbe49))
* **deploy:** back up and restore the attachment storage (S1-08) ([#247](https://github.com/trybun/trybun/issues/247)) ([b46c5f4](https://github.com/trybun/trybun/commit/b46c5f4c1c123fb3e9e696a4c10c507ec62cbad7))
* **deploy:** refuse an impossible restore before it asks and before Trybun stops ([#248](https://github.com/trybun/trybun/issues/248)) ([#255](https://github.com/trybun/trybun/issues/255)) ([d6d85a2](https://github.com/trybun/trybun/commit/d6d85a2bba4b3664359fcfb0a960ceb258bed040))
* **release:** audit the accepted image findings every day ([#644](https://github.com/trybun/trybun/issues/644)) ([#684](https://github.com/trybun/trybun/issues/684)) ([5edcecc](https://github.com/trybun/trybun/commit/5edcecca2965a787b77cf7d22cdc098e75053af3))
* **release:** end accepted image findings by their kind, not by a date ([#644](https://github.com/trybun/trybun/issues/644)) ([#679](https://github.com/trybun/trybun/issues/679)) ([dd04333](https://github.com/trybun/trybun/commit/dd04333a26c18675d30720547563a05ad01379b3))
* **server:** implement the permission layer (S1-04) ([#225](https://github.com/trybun/trybun/issues/225)) ([21c748c](https://github.com/trybun/trybun/commit/21c748c0d07c8bfc4767fe8747add6b5bb00d8a7))
* **server:** implement the ticket model (S1-05) ([#226](https://github.com/trybun/trybun/issues/226)) ([99975f0](https://github.com/trybun/trybun/commit/99975f0289fcad6dc1242b859cbc94c78b068a4d))
* **server:** implement ticket statuses and resolution confirmation (S1-06) ([#231](https://github.com/trybun/trybun/issues/231)) ([8152ff0](https://github.com/trybun/trybun/commit/8152ff045d439d393d78c8756fd1dc438eb5a729))
* **server:** search and look up projects, organizations and people for the ticket filters ([#284](https://github.com/trybun/trybun/issues/284)) ([1e20e15](https://github.com/trybun/trybun/commit/1e20e157703966e2ab64776a24233124c2a5ceef))
* **server:** teal e-mail links and the brand teal palette spec implemented ([#578](https://github.com/trybun/trybun/issues/578)) ([6993601](https://github.com/trybun/trybun/commit/69936014dadfb7e959581a4d6bcb2223bdc9885a))
* **server:** tell in person references whether the account is anonymized ([#727](https://github.com/trybun/trybun/issues/727)) ([#738](https://github.com/trybun/trybun/issues/738)) ([705e9d2](https://github.com/trybun/trybun/commit/705e9d234c908f3e71423f536d58fdfeffd33ff1)), closes [#719](https://github.com/trybun/trybun/issues/719)
* **ui:** add a popup search input and checkbox items to Combobox ([#285](https://github.com/trybun/trybun/issues/285)) ([1bcaaaa](https://github.com/trybun/trybun/commit/1bcaaaac6bf69c87ce9a28d8fae8eeb65c354fcb))
* **ui:** add the GFM editor and the shared Markdown pipeline (S1-07) ([#234](https://github.com/trybun/trybun/issues/234)) ([153a215](https://github.com/trybun/trybun/commit/153a215e1a2bd5001f6bc3b6983f3c617176723b))
* **ui:** keep a pending button's label and focus and say what is under way ([#719](https://github.com/trybun/trybun/issues/719)) ([#741](https://github.com/trybun/trybun/issues/741)) ([ffa354a](https://github.com/trybun/trybun/commit/ffa354a6a519e92dbe03830965d0b0b678cfc8a2))
* **ui:** keep the confirmation of a pending ConfirmDialog with its label and focus ([#719](https://github.com/trybun/trybun/issues/719)) ([#744](https://github.com/trybun/trybun/issues/744)) ([38ffc3d](https://github.com/trybun/trybun/commit/38ffc3dba8fcdf8d7ca163e55e6b621f4978352b))
* **ui:** keep the label of show more with a spinner while it reads a page ([#719](https://github.com/trybun/trybun/issues/719)) ([#753](https://github.com/trybun/trybun/issues/753)) ([86ef73b](https://github.com/trybun/trybun/commit/86ef73bc4550237a8f9c7a74f60eae53f2c5477a))
* **ui:** lay out and write the Keycloak e-mails in Trybun's design system ([#685](https://github.com/trybun/trybun/issues/685)) ([#698](https://github.com/trybun/trybun/issues/698)) ([ae7ab24](https://github.com/trybun/trybun/commit/ae7ab241f6515879366719d44585a8cbdc796a19))
* **ui:** name the icon sizes by role ([#581](https://github.com/trybun/trybun/issues/581)) ([#703](https://github.com/trybun/trybun/issues/703)) ([76dd7cc](https://github.com/trybun/trybun/commit/76dd7ccfcde2c47514c7eb7bce92f8c2aec2bdb2))
* **ui:** name today's motion timing as tokens ([#581](https://github.com/trybun/trybun/issues/581)) ([#702](https://github.com/trybun/trybun/issues/702)) ([ac3dab2](https://github.com/trybun/trybun/commit/ac3dab26274958dd340bd514c7d6dd28cb82b714))
* **ui:** open attachment images in a new tab ([#246](https://github.com/trybun/trybun/issues/246)) ([#253](https://github.com/trybun/trybun/issues/253)) ([5a1fc2a](https://github.com/trybun/trybun/commit/5a1fc2a593ec8114cba64faec58980471ee3ed30))
* **ui:** radii by role and a cn that merges the role names ([#587](https://github.com/trybun/trybun/issues/587)) ([823afcc](https://github.com/trybun/trybun/commit/823afcc5341cf3e38f40ffeba38506224e51f6ab))
* **ui:** render markdown at the size of where it is read ([#596](https://github.com/trybun/trybun/issues/596)) ([cb2fce7](https://github.com/trybun/trybun/commit/cb2fce77d93020043c74296848481d5d2c3af2d0))
* **ui:** show ticket statuses, priorities and account states with one badge each ([#719](https://github.com/trybun/trybun/issues/719)) ([#729](https://github.com/trybun/trybun/issues/729)) ([824ef10](https://github.com/trybun/trybun/commit/824ef10e1e4caf619c63700a3425da84c6af8f83))
* **ui:** size the menu items with a token ([#663](https://github.com/trybun/trybun/issues/663)) ([ba633e8](https://github.com/trybun/trybun/commit/ba633e8aac73c8cf04babaeafe33f116d8689575))
* **ui:** size the rows of a table body with a token ([#666](https://github.com/trybun/trybun/issues/666)) ([cf9ceeb](https://github.com/trybun/trybun/commit/cf9ceeb6ba45111e9a8c6f57e8db94e5a05cfc41))
* **ui:** size the side-navigation items with a token ([#664](https://github.com/trybun/trybun/issues/664)) ([51f5c20](https://github.com/trybun/trybun/commit/51f5c20ea168f51f4b199ac99c1d0a52304fa97f))
* **ui:** style the Keycloak sign-in pages with the design system ([#685](https://github.com/trybun/trybun/issues/685)) ([#693](https://github.com/trybun/trybun/issues/693)) ([cd63a1e](https://github.com/trybun/trybun/commit/cd63a1e989a5f47f04b3f89343b7938c39074848))
* **ui:** teal brand tokens for action, focus, links and selection ([#575](https://github.com/trybun/trybun/issues/575)) ([4b15788](https://github.com/trybun/trybun/commit/4b1578891cdc5d5dcdeda1406b19da3dc5361c11))
* **ui:** teal-tinted neutral scale, surface layers, status and shadow tokens ([#585](https://github.com/trybun/trybun/issues/585)) ([cfe2619](https://github.com/trybun/trybun/commit/cfe2619049611cdfb54a8c0520c7263c03302a01))
* **ui:** text styles by role with Heading, Text and Identifier ([#588](https://github.com/trybun/trybun/issues/588)) ([9f5a774](https://github.com/trybun/trybun/commit/9f5a7747fc92344bcc146ec36b3ba8a117023e33))
* **ui:** the Undo toast stays until the person acts on it ([#719](https://github.com/trybun/trybun/issues/719)) ([#769](https://github.com/trybun/trybun/issues/769)) ([bd28aa4](https://github.com/trybun/trybun/commit/bd28aa4087996524702161c3f6d80f87b01b127b))
* **ui:** title the Keycloak sign-in pages and keep their field corners ([#685](https://github.com/trybun/trybun/issues/685)) ([#700](https://github.com/trybun/trybun/issues/700)) ([c130dc2](https://github.com/trybun/trybun/commit/c130dc259dffdb249641f312bb4ca91c4dfe8cca))
* **web:** a translated, descriptive tab title for every page ([#407](https://github.com/trybun/trybun/issues/407)) ([#410](https://github.com/trybun/trybun/issues/410)) ([2886e07](https://github.com/trybun/trybun/commit/2886e079a7b8ae2bb338f00ddc5780222479d2e3))
* **web:** add the end-user portal (S1-09) ([#240](https://github.com/trybun/trybun/issues/240)) ([9ee9b0e](https://github.com/trybun/trybun/commit/9ee9b0e31cdd4ae80822d6f646a2a703b08f01ef))
* **web:** add the team ticket view and full form (S1-10) ([#256](https://github.com/trybun/trybun/issues/256)) ([5195c83](https://github.com/trybun/trybun/commit/5195c833e5093df54da2dc684e0261ec9d37833e))
* **web:** changes said in place, and the situation map's first places (S1-22 PR 1) ([#781](https://github.com/trybun/trybun/issues/781)) ([b30d41f](https://github.com/trybun/trybun/commit/b30d41f16c020bafca3afe582fe4f7e55675194c))
* **web:** end every paged list with one accessible show-more button ([#619](https://github.com/trybun/trybun/issues/619)) ([238b0ea](https://github.com/trybun/trybun/commit/238b0ea35a2b486147ec18bc6450e670c1171945))
* **web:** every confirmation keeps its refusal inside and waits for its change (S1-22 PR 2) ([#785](https://github.com/trybun/trybun/issues/785)) ([da523c2](https://github.com/trybun/trybun/commit/da523c2ee29eb50b017e5be2e1773e369949b0e2))
* **web:** every removal shows its kind, and Unarchive stands in the banner (S1-22 PR 3) ([#786](https://github.com/trybun/trybun/issues/786)) ([dfcb8d7](https://github.com/trybun/trybun/commit/dfcb8d796df4a2c3b111e56a9994f7d5f89ac75f))
* **web:** fit the narrow columns of the ticket list to their text ([#665](https://github.com/trybun/trybun/issues/665)) ([6fce2f5](https://github.com/trybun/trybun/commit/6fce2f5eb6fc47442e04270da534bd9c6beac71b))
* **web:** give the six remaining lists their states and a line for a list not refreshed ([#719](https://github.com/trybun/trybun/issues/719)) ([#747](https://github.com/trybun/trybun/issues/747)) ([f446d4e](https://github.com/trybun/trybun/commit/f446d4ebbf01bab290cb7a2451f28f928c668f1e))
* **web:** keep every button whose press is the action pending with its label and focus ([#719](https://github.com/trybun/trybun/issues/719)) ([#745](https://github.com/trybun/trybun/issues/745)) ([46a6718](https://github.com/trybun/trybun/commit/46a67184e89f7f0b2d1acf9b2934150290a7bba4))
* **web:** load every option of the ticket list filters ([#276](https://github.com/trybun/trybun/issues/276)) ([faef288](https://github.com/trybun/trybun/commit/faef288b2e65dfe2f2a5667fc737809b09b948b5))
* **web:** no success toast where the ticket view shows the outcome ([#719](https://github.com/trybun/trybun/issues/719)) ([#780](https://github.com/trybun/trybun/issues/780)) ([89f2684](https://github.com/trybun/trybun/commit/89f26844597814dd75f308a13f7332419f3fa95a))
* **web:** one searchable picker per ticket list filter ([#290](https://github.com/trybun/trybun/issues/290)) ([64f2ec1](https://github.com/trybun/trybun/commit/64f2ec17fc533e6f1453e3e1d0a936a857be35cf))
* **web:** read the pending invitations of a page of accounts in one request ([#357](https://github.com/trybun/trybun/issues/357)) ([#359](https://github.com/trybun/trybun/issues/359)) ([a5c676c](https://github.com/trybun/trybun/commit/a5c676c58f6eefdd5a978259b6ad241aa6be086a))
* **web:** share the description list and the table of records ([#602](https://github.com/trybun/trybun/issues/602)) ([a3a2b4f](https://github.com/trybun/trybun/commit/a3a2b4fd3d717babc72e0cfd5495cc32f4d48022))
* **web:** show a skeleton of the page while a route loads ([#719](https://github.com/trybun/trybun/issues/719)) ([#750](https://github.com/trybun/trybun/issues/750)) ([646a4c0](https://github.com/trybun/trybun/commit/646a4c0d8165792f881d907583ac6fa5fc0919a0))
* **web:** show an empty list or view as one Empty with three uses ([#719](https://github.com/trybun/trybun/issues/719)) ([#748](https://github.com/trybun/trybun/issues/748)) ([4afe5b1](https://github.com/trybun/trybun/commit/4afe5b1707a3aab08c8902af79969392f613c8ad))
* **web:** show the ticket type on phone cards and in the tablet table ([#294](https://github.com/trybun/trybun/issues/294)) ([67b042c](https://github.com/trybun/trybun/commit/67b042c630c2d6fcd30264741d8ebdd2f8c49b9f))
* **web:** show Try again under way and give every paged list one part for its states ([#719](https://github.com/trybun/trybun/issues/719)) ([#746](https://github.com/trybun/trybun/issues/746)) ([dceb47a](https://github.com/trybun/trybun/commit/dceb47ab6ed25be25d53a18484331e1f14c82168))
* **web:** sign out on the "Too many requests" notice of the application shell ([#384](https://github.com/trybun/trybun/issues/384)) ([#424](https://github.com/trybun/trybun/issues/424)) ([5c8a58b](https://github.com/trybun/trybun/commit/5c8a58be95a9469fae5d3222ad218aad2f620b8e))
* **web:** the page an action leads to takes the focus, and inline editors return it (S1-22 PR 4) ([#787](https://github.com/trybun/trybun/issues/787)) ([2a78111](https://github.com/trybun/trybun/commit/2a78111a8d06ea71b983029bd212baeb472afabd))


### Fixed

* **agents:** check the identity of the recorded applications before a reuse and in the watch ([#456](https://github.com/trybun/trybun/issues/456)) ([#467](https://github.com/trybun/trybun/issues/467)) ([7fb35ad](https://github.com/trybun/trybun/commit/7fb35ad4df82bac5bf0d4e4c0a43ab62f7ccedf3))
* **agents:** leave a successor's descriptor alone in test-env-down.sh ([#468](https://github.com/trybun/trybun/issues/468)) ([#477](https://github.com/trybun/trybun/issues/477)) ([7e16ee3](https://github.com/trybun/trybun/commit/7e16ee32b1d4eed6c09445688f69c5e3d1ab5701))
* **agents:** let the QA test environment start as empty as CI with --reset ([#352](https://github.com/trybun/trybun/issues/352)) ([#354](https://github.com/trybun/trybun/issues/354)) ([aa13295](https://github.com/trybun/trybun/commit/aa1329593cf6cb31ba363b38039e6b64dc2f4b8c))
* **agents:** pass the stubbed health checks of test-env tests once the app serves ([#522](https://github.com/trybun/trybun/issues/522)) ([#529](https://github.com/trybun/trybun/issues/529)) ([8fb24e8](https://github.com/trybun/trybun/commit/8fb24e8f02a8728d370072d15b7cc9b875af512b))
* **agents:** read the test-env descriptor once in the --foreground owner and replace it atomically ([#466](https://github.com/trybun/trybun/issues/466)) ([cf69e2a](https://github.com/trybun/trybun/commit/cf69e2a48c8340035111ec21160ccedad7b27b97))
* **agents:** report a failed compose down of the QA test environment stop ([#449](https://github.com/trybun/trybun/issues/449)) ([#451](https://github.com/trybun/trybun/issues/451)) ([2ac366f](https://github.com/trybun/trybun/commit/2ac366fa224f9c3d33d251a95e07911d2d1a4bf7))
* **agents:** signal no recorded application PIDs on a later stop of the QA test environment ([#452](https://github.com/trybun/trybun/issues/452)) ([#454](https://github.com/trybun/trybun/issues/454)) ([d5fa36c](https://github.com/trybun/trybun/commit/d5fa36c4ac88ff00d6a109194e9e4896d0b33123))
* **agents:** signal only the QA test environment's own process groups on a stop ([#453](https://github.com/trybun/trybun/issues/453)) ([#455](https://github.com/trybun/trybun/issues/455)) ([a7b083d](https://github.com/trybun/trybun/commit/a7b083dde76093c79ad80fc2c5bdee059b92a3f7))
* **agents:** signal only the spec's own processes in the cleanup of test-env-up.spec.js ([#458](https://github.com/trybun/trybun/issues/458)) ([#465](https://github.com/trybun/trybun/issues/465)) ([734df43](https://github.com/trybun/trybun/commit/734df43dda728b83898e1094ad75c829d59ea3cf))
* **agents:** wait for each stand-in program of the test-env tests to lead its group ([#520](https://github.com/trybun/trybun/issues/520)) ([#521](https://github.com/trybun/trybun/issues/521)) ([60d19f7](https://github.com/trybun/trybun/commit/60d19f78eda7c871c463e84e73ce7346ea5ef294))
* **ci:** fail on any failed command of a pipe, and scan releases without the Trivy cache ([#565](https://github.com/trybun/trybun/issues/565)) ([d19e25a](https://github.com/trybun/trybun/commit/d19e25a32bcd2f87549fc6e3a8d824e7647ccf3c))
* **ci:** narrow the release tokens, pass the matrix service through env, pin the audit's Node ([#570](https://github.com/trybun/trybun/issues/570)) ([6556155](https://github.com/trybun/trybun/commit/6556155e99f4fa27104d5995ef4db401947bf215))
* **ci:** report a failed daily image scan in one tracking issue ([#569](https://github.com/trybun/trybun/issues/569)) ([0fc5852](https://github.com/trybun/trybun/commit/0fc585254b7a5257ddabf1bd6c5503faf990b641))
* **config:** check class strings in constants and class props ([#612](https://github.com/trybun/trybun/issues/612)) ([6ad70b6](https://github.com/trybun/trybun/commit/6ad70b607d22dd8fe25bc87e2160232a32e08bb8))
* **config:** check commit messages before the commit and the push ([#438](https://github.com/trybun/trybun/issues/438)) ([#444](https://github.com/trybun/trybun/issues/444)) ([641b53c](https://github.com/trybun/trybun/commit/641b53cfd2c758c0273ad0deb93603238cfdcbdf))
* **config:** check the commit sign-off before the push ([#445](https://github.com/trybun/trybun/issues/445)) ([#447](https://github.com/trybun/trybun/issues/447)) ([dc59fd3](https://github.com/trybun/trybun/commit/dc59fd331e6f2dd33ed59ee5c711bcbfe169182f))
* **config:** keep the import resolver of the lint from reading NODE_PATH ([#657](https://github.com/trybun/trybun/issues/657)) ([08ff555](https://github.com/trybun/trybun/commit/08ff5551834bf593dcdc8e750ae4b61c9cc4dbd7))
* **deploy:** name the files of the sign-in theme by their content hash ([#690](https://github.com/trybun/trybun/issues/690)) ([#710](https://github.com/trybun/trybun/issues/710)) ([5bc6169](https://github.com/trybun/trybun/commit/5bc6169937e450953e7e4b2f7bb79622830e8160))
* **deploy:** recreate a service when the files it mounts change ([#690](https://github.com/trybun/trybun/issues/690)) ([#709](https://github.com/trybun/trybun/issues/709)) ([10ab2bb](https://github.com/trybun/trybun/commit/10ab2bbd1e022e018a9480989b4fc8f2c952c086))
* **deploy:** run the database container as postgres and remove gosu from its image ([#645](https://github.com/trybun/trybun/issues/645)) ([2827a2a](https://github.com/trybun/trybun/commit/2827a2a866cb276e964d0ece360bebd80fea4614))
* **deploy:** run the pinned pnpm for the fetch of the server and web images ([#567](https://github.com/trybun/trybun/issues/567)) ([e141edd](https://github.com/trybun/trybun/commit/e141edd43c09ab93a99ad59613f9f7fd802060db)), closes [#566](https://github.com/trybun/trybun/issues/566)
* **deploy:** stop a hung Docker or tar call of the deployment package ([#717](https://github.com/trybun/trybun/issues/717)) ([#720](https://github.com/trybun/trybun/issues/720)) ([4093071](https://github.com/trybun/trybun/commit/4093071f04ffafc639fa71d8f9d762985e5078a0))
* **deploy:** stop the daily backup at its first failing step ([#249](https://github.com/trybun/trybun/issues/249)) ([#250](https://github.com/trybun/trybun/issues/250)) ([3fb894c](https://github.com/trybun/trybun/commit/3fb894c106ed19c5e79329d9113a4e9700f9da41))
* **deps:** accept the picomatch ReDoS advisory GHSA-fc5q-39xc-vjpf until a fix exists ([#375](https://github.com/trybun/trybun/issues/375)) ([#376](https://github.com/trybun/trybun/issues/376)) ([87314ea](https://github.com/trybun/trybun/commit/87314ea38c58114e80da207e7a0a7558f48bbdaf))
* **deps:** bump @hookform/resolvers from 6.0.0 to 7.0.1 ([#266](https://github.com/trybun/trybun/issues/266)) ([46673c1](https://github.com/trybun/trybun/commit/46673c1c9c6f595c3be3f2d6e4321b19765e1412))
* **deps:** bump caddy from 2.11.7-alpine to 2.11.7-alpine ([#264](https://github.com/trybun/trybun/issues/264)) ([e68cd78](https://github.com/trybun/trybun/commit/e68cd786d507068e95aac87b798fb0a8f13e3b5b))
* **deps:** bump chrislusf/seaweedfs from 4.51 to 4.52 in the docker-compose group ([#281](https://github.com/trybun/trybun/issues/281)) ([99a2a95](https://github.com/trybun/trybun/commit/99a2a95a544f36274ff636866d227c6229932f30))
* **deps:** bump clamav/clamav from 1.5.4 to 1.5.4 ([#460](https://github.com/trybun/trybun/issues/460)) ([a49ab70](https://github.com/trybun/trybun/commit/a49ab70ba27e32335ae904f22307163ce8c5522e))
* **deps:** bump fast-uri from 3.1.8 to 3.1.9 ([#223](https://github.com/trybun/trybun/issues/223)) ([bd019e1](https://github.com/trybun/trybun/commit/bd019e1533197cda6bc75f56a5e724224accf85c))
* **deps:** bump keycloak/keycloak from 26.8.2-1 to 26.8.2-2 ([#363](https://github.com/trybun/trybun/issues/363)) ([53e76ca](https://github.com/trybun/trybun/commit/53e76ca464f636d757744391ff7243553130746e))
* **deps:** bump keycloak/keycloak from 26.8.2-2 to 26.8.2-3 ([#461](https://github.com/trybun/trybun/issues/461)) ([e145974](https://github.com/trybun/trybun/commit/e1459747eb740cc59a539dd7cd1b734bb060075d))
* **deps:** bump Node.js to 24.22.1 in the images, CI and local development ([#261](https://github.com/trybun/trybun/issues/261)) ([ac31e07](https://github.com/trybun/trybun/commit/ac31e07b75c5888680dbf8d8f52c9b9aed503c18))
* **deps:** bump pgvector/pgvector from `5895949` to `ab49524` in /docker/postgres ([#463](https://github.com/trybun/trybun/issues/463)) ([09e0ac3](https://github.com/trybun/trybun/commit/09e0ac3c02c93eb4f2e35ec680708a2b3a63bc57))
* **deps:** bump pgvector/pgvector from `9d9c930` to `5895949` in /docker/postgres ([#262](https://github.com/trybun/trybun/issues/262)) ([a044171](https://github.com/trybun/trybun/commit/a044171ca89c730b7dd3013617263d5d8338ad78))
* **deps:** bump pgvector/pgvector in /docker/postgres ([09e0ac3](https://github.com/trybun/trybun/commit/09e0ac3c02c93eb4f2e35ec680708a2b3a63bc57))
* **deps:** bump pgvector/pgvector in /docker/postgres ([a044171](https://github.com/trybun/trybun/commit/a044171ca89c730b7dd3013617263d5d8338ad78))
* **deps:** bump postgres from `10a5c69` to `9ba53c7` in /docker/backup ([#462](https://github.com/trybun/trybun/issues/462)) ([21e8438](https://github.com/trybun/trybun/commit/21e84381b9a4ad3053c699a811136bbb7b2c67c7))
* **deps:** bump qs from 6.16.0 to 6.17.1 ([#235](https://github.com/trybun/trybun/issues/235)) ([233386e](https://github.com/trybun/trybun/commit/233386e9d6ca2ba7720893fd060bf53b7d41cf9f))
* **deps:** bump rclone to 1.76.0 and Node.js to 24.22.3 in the images, CI and local development ([ab29a9a](https://github.com/trybun/trybun/commit/ab29a9a680876fcab74cebbd1e1e45f279897e99))
* **deps:** bump the docker-compose group with 2 updates ([#459](https://github.com/trybun/trybun/issues/459)) ([ca56269](https://github.com/trybun/trybun/commit/ca56269469a697336fb8e3494a914063c9dc7054))
* **deps:** bump the docker-compose group with 3 updates ([#361](https://github.com/trybun/trybun/issues/361)) ([9b9f4cd](https://github.com/trybun/trybun/commit/9b9f4cd42d3e30eafd0a628db0590302e1fa38ba))
* **deps:** bump the docker-compose group with 4 updates ([#263](https://github.com/trybun/trybun/issues/263)) ([6596ae3](https://github.com/trybun/trybun/commit/6596ae35351488244ab19d78ce88c60e094cba06))
* **deps:** bump the npm group across 1 directory with 14 updates ([#298](https://github.com/trybun/trybun/issues/298)) ([ea4b34e](https://github.com/trybun/trybun/commit/ea4b34e086323dc183bb67faa0f06a60b8b69c1b))
* **deps:** bump the npm group across 1 directory with 36 updates ([#546](https://github.com/trybun/trybun/issues/546)) ([de5c0b3](https://github.com/trybun/trybun/commit/de5c0b34c7c7389dbb70a6482f3f107fa02e479f))
* **deps:** bump the npm group across 1 directory with 39 updates ([#271](https://github.com/trybun/trybun/issues/271)) ([aaa92c0](https://github.com/trybun/trybun/commit/aaa92c07b726de7914e1848d722fe91c4a3cd7cf))
* **deps:** bump the npm group across 1 directory with 44 updates ([#379](https://github.com/trybun/trybun/issues/379)) ([37e158c](https://github.com/trybun/trybun/commit/37e158ca50b9ba490f9ab77029704ea11489217d))
* **deps:** close the minimatch, glob and deepmerge advisories ([#324](https://github.com/trybun/trybun/issues/324)) ([#325](https://github.com/trybun/trybun/issues/325)) ([4c6b380](https://github.com/trybun/trybun/commit/4c6b38099b5e574bdf9276ecb66b99be331a255e))
* **deps:** move minimatch to 11.0.10 ([#686](https://github.com/trybun/trybun/issues/686)) ([#705](https://github.com/trybun/trybun/issues/705)) ([705e189](https://github.com/trybun/trybun/commit/705e18976039a616391af23c613c9067965f6abb))
* **deps:** override effect 3.20.0 to close the ReDoS advisory GHSA-7589-6fvf-x4pw ([#398](https://github.com/trybun/trybun/issues/398)) ([#399](https://github.com/trybun/trybun/issues/399)) ([03dc0c9](https://github.com/trybun/trybun/commit/03dc0c9b8fc3a79f622e347d5a203743cb9701b6))
* **deps:** override glob to 14.0.6 to close the advisory GHSA-qxr8-q827-836c ([#639](https://github.com/trybun/trybun/issues/639)) ([cf8c549](https://github.com/trybun/trybun/commit/cf8c549c6fa480af597d5ddd6cdab791db3940f4))
* **deps:** update cross-spawn to 7.1.2 (GHSA-ghv9-86vm-4v8m) ([#636](https://github.com/trybun/trybun/issues/636)) ([e543203](https://github.com/trybun/trybun/commit/e543203fc9f500269dea878b9a83d146961f3a00))
* **deps:** update minimatch to 11.0.9 and ws to 8.23.0 and 7.5.14 ([#649](https://github.com/trybun/trybun/issues/649)) ([9fea374](https://github.com/trybun/trybun/commit/9fea374cd11b46a0a45f732fc85c89fc9117eb82))
* **deps:** upgrade CASL to 7.1 with a tag-only subject resolver ([#277](https://github.com/trybun/trybun/issues/277)) ([5b64aef](https://github.com/trybun/trybun/commit/5b64aef28e360f2130d0689cc21fc0ea38536415)), closes [#273](https://github.com/trybun/trybun/issues/273)
* **deps:** upgrade CASL to 7.1.2 and use its TaggedSubject resolver ([#367](https://github.com/trybun/trybun/issues/367)) ([346b168](https://github.com/trybun/trybun/commit/346b1688560c3a3845b3fa1d1504ec2ed93f0fc6))
* **i18n:** use the application's wording on the Keycloak sign-in pages ([#694](https://github.com/trybun/trybun/issues/694)) ([#697](https://github.com/trybun/trybun/issues/697)) ([85008ea](https://github.com/trybun/trybun/commit/85008ea5e773cf478595906f801e3f81d49cb389))
* **server:** listen on the loopback unless the environment sets another address ([#611](https://github.com/trybun/trybun/issues/611)) ([11cea88](https://github.com/trybun/trybun/commit/11cea88578a20f1fc83bef7db14694b69d62abc6))
* **server:** lock the organization of a new ticket's snapshot (S1-05) ([#228](https://github.com/trybun/trybun/issues/228)) ([6ff9b47](https://github.com/trybun/trybun/commit/6ff9b477baba527a450efeb4db47eb6b4ddad8a1))
* **server:** plan an end user's record access in milliseconds, not 250 ms ([#321](https://github.com/trybun/trybun/issues/321)) ([#323](https://github.com/trybun/trybun/issues/323)) ([c5db203](https://github.com/trybun/trybun/commit/c5db203272a3e31e8f7f7491f33a14b74c3d278f))
* **server:** re-check the reason of the unassignment under a lock in every batch ([#229](https://github.com/trybun/trybun/issues/229)) ([#230](https://github.com/trybun/trybun/issues/230)) ([8e8675c](https://github.com/trybun/trybun/commit/8e8675c21085a8816b20374b3281fbbe8c209524))
* **ui:** decide a press of Show more by the end of its own read ([#677](https://github.com/trybun/trybun/issues/677)) ([#687](https://github.com/trybun/trybun/issues/687)) ([635a840](https://github.com/trybun/trybun/commit/635a840ee67d4a6a3adcc2e10780bbd69e616ab8))
* **ui:** give a row of a labelled checkbox, radio button or switch the touch height ([#676](https://github.com/trybun/trybun/issues/676)) ([22514a6](https://github.com/trybun/trybun/commit/22514a6250295d47163389770f8cec80c6c3ae96))
* **ui:** give an unlabelled checkbox a 24 px hit area for a mouse ([#668](https://github.com/trybun/trybun/issues/668)) ([6a5044f](https://github.com/trybun/trybun/commit/6a5044f25275915d18407ecb69b63f427a74b16b))
* **ui:** give Trybun's own components the named text styles ([#581](https://github.com/trybun/trybun/issues/581)) ([#707](https://github.com/trybun/trybun/issues/707)) ([c4d4806](https://github.com/trybun/trybun/commit/c4d4806ed4f269a843479800b169b97fa2aee7c4))
* **ui:** keep the empty Combobox message in the accessibility tree ([#287](https://github.com/trybun/trybun/issues/287)) ([#302](https://github.com/trybun/trybun/issues/302)) ([7392c8d](https://github.com/trybun/trybun/commit/7392c8d7a5655c03ef5804867994ea189d9bcd72))
* **ui:** keep the focus in a list when its focused row is removed ([#775](https://github.com/trybun/trybun/issues/775)) ([#779](https://github.com/trybun/trybun/issues/779)) ([acaddf9](https://github.com/trybun/trybun/commit/acaddf996e5cfe10e2fe930ebe5e98243bb4b434))
* **ui:** keep the marks of a radio button, a switch and the current tab in forced colours ([#631](https://github.com/trybun/trybun/issues/631)) ([f0e172d](https://github.com/trybun/trybun/commit/f0e172d35a3826f4b40a9445053c1877dd9956f5))
* **ui:** measure the label reserve of a table in the next frame, without a ResizeObserver loop ([70217b5](https://github.com/trybun/trybun/commit/70217b58849beb4d22956a8c02f0f7815ce4e273)), closes [#730](https://github.com/trybun/trybun/issues/730)
* **ui:** outline a tab in forced colours only when it has the focus ([#617](https://github.com/trybun/trybun/issues/617)) ([ae950bd](https://github.com/trybun/trybun/commit/ae950bd21890572a37cf43b9bbfd24fecf25abf8))
* **ui:** show the keyboard focus and the highlighted item in forced colours ([#627](https://github.com/trybun/trybun/issues/627)) ([120bc0a](https://github.com/trybun/trybun/commit/120bc0a5ef744beee100bfb184f7f0241866adf0))
* **ui:** show tooltips on the Attach files and More formatting buttons ([#245](https://github.com/trybun/trybun/issues/245)) ([#251](https://github.com/trybun/trybun/issues/251)) ([e351f84](https://github.com/trybun/trybun/commit/e351f84a377d8a8edfc2221c1e63a1ccc0a83b52))
* **ui:** size the hit area of a switch independently of the border ([#672](https://github.com/trybun/trybun/issues/672)) ([dcd3932](https://github.com/trybun/trybun/commit/dcd3932fb6b1d8522b44e4984421d5a7f2565b50))
* **ui:** stop the ResizeObserver loop of the toast content and keep the hidden content of a taller toast from taking taps on phones ([2bc2ea5](https://github.com/trybun/trybun/commit/2bc2ea565d058dfc4842b83cf6b3a269c692d250)), closes [#730](https://github.com/trybun/trybun/issues/730)
* **web:** allow the dev overlay's style elements under next dev ([#317](https://github.com/trybun/trybun/issues/317)) ([95fdb93](https://github.com/trybun/trybun/commit/95fdb9301efcad56680a415db4c6516c29294ffd))
* **web:** calibrate the CPU slowdown on the pooled median of its readings ([#523](https://github.com/trybun/trybun/issues/523)) ([#536](https://github.com/trybun/trybun/issues/536)) ([2e91222](https://github.com/trybun/trybun/commit/2e91222aa89f270124496bae0dd87654127f4a47))
* **web:** close the invitation confirmation when the invitation is no longer pending ([#368](https://github.com/trybun/trybun/issues/368)) ([#387](https://github.com/trybun/trybun/issues/387)) ([da318a2](https://github.com/trybun/trybun/commit/da318a2c886bef8d77be1729c1bf752b43c4e3df))
* **web:** find the posted comment of the E2E test as its timeline item ([#517](https://github.com/trybun/trybun/issues/517)) ([#518](https://github.com/trybun/trybun/issues/518)) ([f94cf54](https://github.com/trybun/trybun/commit/f94cf545b83f0dfa22c48ba25b5e02ab4e101603))
* **web:** fit the ticket table in every language and check it per locale ([#295](https://github.com/trybun/trybun/issues/295)) ([#299](https://github.com/trybun/trybun/issues/299)) ([01f988c](https://github.com/trybun/trybun/commit/01f988cd63f085781ba5da2d5661ac86a4ad49e9))
* **web:** give the CSP nonce of the page to the style elements of Base UI, which the strict style-src blocked, also after a refresh of the page ([70217b5](https://github.com/trybun/trybun/commit/70217b58849beb4d22956a8c02f0f7815ce4e273))
* **web:** import the lazily loaded editor before the component tests ([#511](https://github.com/trybun/trybun/issues/511)) ([#512](https://github.com/trybun/trybun/issues/512)) ([5a4c4c1](https://github.com/trybun/trybun/commit/5a4c4c11947d4dafcb3916e50d117be05b00931c))
* **web:** keep the focus on a ticket field while its change saves ([#775](https://github.com/trybun/trybun/issues/775)) ([#777](https://github.com/trybun/trybun/issues/777)) ([eedd9f1](https://github.com/trybun/trybun/commit/eedd9f16d53a7cec494da32f48e77438d66a3b70))
* **web:** keep the focused element clear of the bars of the shell ([#755](https://github.com/trybun/trybun/issues/755)) ([#757](https://github.com/trybun/trybun/issues/757)) ([e861701](https://github.com/trybun/trybun/commit/e861701c90d6c4282e9623d31e5fcd2a8f32af50))
* **web:** keep the header menu buttons in place while the page hydrates ([#311](https://github.com/trybun/trybun/issues/311)) ([#351](https://github.com/trybun/trybun/issues/351)) ([96ca360](https://github.com/trybun/trybun/commit/96ca360d2670ecdabc7fb5b839ea2c9580432944))
* **web:** keep the invitation's offer with the pressed sign-in pending and say a failure ([#764](https://github.com/trybun/trybun/issues/764)) ([#767](https://github.com/trybun/trybun/issues/767)) ([4eca0af](https://github.com/trybun/trybun/commit/4eca0afc173ed438ccd136c3dfe4eb27a94c9025))
* **web:** keep the keyboard where a click in the content was ([#762](https://github.com/trybun/trybun/issues/762)) ([#763](https://github.com/trybun/trybun/issues/763)) ([f45b02b](https://github.com/trybun/trybun/commit/f45b02b0089582623cdd74225c87e5877e621c9e))
* **web:** keep the lazy dialog buttons in place while the page hydrates ([#308](https://github.com/trybun/trybun/issues/308)) ([#309](https://github.com/trybun/trybun/issues/309)) ([993d354](https://github.com/trybun/trybun/commit/993d354b1c759066bf3f2ce2f597a4ea2821e149))
* **web:** keep the loaded rows when Load more fails ([#434](https://github.com/trybun/trybun/issues/434)) ([#436](https://github.com/trybun/trybun/issues/436)) ([4eb6945](https://github.com/trybun/trybun/commit/4eb6945a4be71c301d473cbdef5a947262860c2f))
* **web:** keep the sharing actions inside the title cell on tablets ([#296](https://github.com/trybun/trybun/issues/296)) ([#297](https://github.com/trybun/trybun/issues/297)) ([fd85289](https://github.com/trybun/trybun/commit/fd85289cccff493b0dbd79ae5ff16aaea7be6365))
* **web:** keep Zod out of the first load of the application shell ([#372](https://github.com/trybun/trybun/issues/372)) ([#373](https://github.com/trybun/trybun/issues/373)) ([c983cc9](https://github.com/trybun/trybun/commit/c983cc96a43adc260428b26a5409c91af9d14334))
* **web:** move focus to form errors instead of live regions ([#593](https://github.com/trybun/trybun/issues/593)) ([46abae1](https://github.com/trybun/trybun/commit/46abae10904ce68a1c7c1fd92cba2208be9e6833))
* **web:** name every person with PersonName, never a living account as deleted ([#727](https://github.com/trybun/trybun/issues/727)) ([#739](https://github.com/trybun/trybun/issues/739)) ([19c3965](https://github.com/trybun/trybun/commit/19c39655f430a91ad14b83281d1f624448764b15)), closes [#719](https://github.com/trybun/trybun/issues/719)
* **web:** render the pending invitations of the Accounts page on the server ([#310](https://github.com/trybun/trybun/issues/310)) ([#355](https://github.com/trybun/trybun/issues/355)) ([7d323d1](https://github.com/trybun/trybun/commit/7d323d1e4726bde9ca9aa9b9f0b9e17a5a1dbf35))
* **web:** run the E2E accessibility check after a rendering update ([#514](https://github.com/trybun/trybun/issues/514)) ([#516](https://github.com/trybun/trybun/issues/516)) ([c2cd870](https://github.com/trybun/trybun/commit/c2cd870334cea6eb26a87c612cbb302a19be9e50))
* **web:** run the E2E accessibility check after the animations of the page ([#502](https://github.com/trybun/trybun/issues/502)) ([#504](https://github.com/trybun/trybun/issues/504)) ([0fee8ec](https://github.com/trybun/trybun/commit/0fee8ec8fe2587c3967285f085516b3eb3c13818))
* **web:** run the query notifications of the DOM tests inside act() ([#496](https://github.com/trybun/trybun/issues/496)) ([#497](https://github.com/trybun/trybun/issues/497)) ([4a4e7de](https://github.com/trybun/trybun/commit/4a4e7dedd58a6cc175b0f885e3f95e7d0d0bcbbd))
* **web:** search the projects and organizations of the invite form on the server ([#473](https://github.com/trybun/trybun/issues/473)) ([#475](https://github.com/trybun/trybun/issues/475)) ([972c511](https://github.com/trybun/trybun/commit/972c511152a8fb0f5a02af0c13ed365629f5b5ac))
* **web:** show a translated error page and the rate-limited notice on every page ([#382](https://github.com/trybun/trybun/issues/382)) ([#400](https://github.com/trybun/trybun/issues/400)) ([434a3e6](https://github.com/trybun/trybun/commit/434a3e61c5987438d3aee4d7b6a6b50a0d6631c9))
* **web:** show a translated not-found page on every page ([#401](https://github.com/trybun/trybun/issues/401)) ([#403](https://github.com/trybun/trybun/issues/403)) ([0b8e04d](https://github.com/trybun/trybun/commit/0b8e04df4eaa7c7a5f95d2ab8033e854181ae024))
* **web:** show that sign-out works and say when it fails ([#425](https://github.com/trybun/trybun/issues/425)) ([#765](https://github.com/trybun/trybun/issues/765)) ([76b01fe](https://github.com/trybun/trybun/commit/76b01fedd3635b3015cdcab21d062ef65469da89))
* **web:** show the error of a failed first read of the pending invitations ([#437](https://github.com/trybun/trybun/issues/437)) ([#448](https://github.com/trybun/trybun/issues/448)) ([d789142](https://github.com/trybun/trybun/commit/d789142768f48abaf9862a469b092aea7c0e1f42))
* **web:** show the error of a failed read of the options of pickers and dialogs ([#471](https://github.com/trybun/trybun/issues/471)) ([#478](https://github.com/trybun/trybun/issues/478)) ([683a28d](https://github.com/trybun/trybun/commit/683a28df7010267b83c331695dd0ae1378ccf3e7))
* **web:** show the loading state of the Accounts list and never retry a refused read ([#427](https://github.com/trybun/trybun/issues/427)) ([#429](https://github.com/trybun/trybun/issues/429)) ([6cfd7da](https://github.com/trybun/trybun/commit/6cfd7da0ebb48dcecb17da16e3000784d04168b7))
* **web:** show the loading state of the other lists before their first read settles ([#428](https://github.com/trybun/trybun/issues/428)) ([#469](https://github.com/trybun/trybun/issues/469)) ([52d4aa3](https://github.com/trybun/trybun/commit/52d4aa395b9132ada1c09aab363661da54b7ea47))
* **web:** show the wait and Reload page when any client query is refused ([#433](https://github.com/trybun/trybun/issues/433)) ([#470](https://github.com/trybun/trybun/issues/470)) ([59afb97](https://github.com/trybun/trybun/commit/59afb9724ed9a8d1497c82fea63b180ea32e05f0))
* **web:** show the wait and Reload page when the Accounts list is refused ([#430](https://github.com/trybun/trybun/issues/430)) ([#432](https://github.com/trybun/trybun/issues/432)) ([174b16b](https://github.com/trybun/trybun/commit/174b16bcab860247213bf6db36be7f2a028226a5))
* **web:** tell a rate-limited Administrator to wait instead of showing the not-found page ([#356](https://github.com/trybun/trybun/issues/356)) ([#381](https://github.com/trybun/trybun/issues/381)) ([a1fbf2d](https://github.com/trybun/trybun/commit/a1fbf2d6797b0709592979c1fea926eb24da0fdf))
* **web:** tell the person when a ticket list filter reaches 50 values ([#314](https://github.com/trybun/trybun/issues/314)) ([cb7b0e0](https://github.com/trybun/trybun/commit/cb7b0e09f72ba5c106f99138f33a8b1a4b9d8d7c))
* **web:** translate the tab title of a not-found page after a client-side navigation ([#404](https://github.com/trybun/trybun/issues/404)) ([#406](https://github.com/trybun/trybun/issues/406)) ([e213f95](https://github.com/trybun/trybun/commit/e213f95e61dd923d67cbfb940b7d316c3033bc50))

## [0.4.0](https://github.com/trybun/trybun/compare/v0.3.0...v0.4.0) (2026-11-03)


### Added

* **web:** collapse the side navigation to icons on desktop ([#215](https://github.com/trybun/trybun/issues/215)) ([#219](https://github.com/trybun/trybun/issues/219)) ([52a1264](https://github.com/trybun/trybun/commit/52a1264efb8856ecbcd88150b4dfc812c13cd766))
* **web:** full-width lists, readable-width forms in the app shell ([#179](https://github.com/trybun/trybun/issues/179)) ([#194](https://github.com/trybun/trybun/issues/194)) ([36e6d8f](https://github.com/trybun/trybun/commit/36e6d8f7c54feac4e85040c303a5dba1dde969c1))
* **web:** show item names as tooltips on the collapsed side navigation ([#217](https://github.com/trybun/trybun/issues/217)) ([#221](https://github.com/trybun/trybun/issues/221)) ([3826eb1](https://github.com/trybun/trybun/commit/3826eb1ad401025af0d1ab288ae2b06d86f9981f))


### Fixed

* **deps:** bump postgres to 18.6-alpine3.24 in /docker/backup ([#197](https://github.com/trybun/trybun/issues/197)) ([1e00165](https://github.com/trybun/trybun/commit/1e0016568eaf00af70e8eaec48e942be8846820d))
* **deps:** bump the docker-compose group with 2 updates ([#198](https://github.com/trybun/trybun/issues/198)) ([9e1af41](https://github.com/trybun/trybun/commit/9e1af41bd3c5eeb625ffacdd6c760da8a56c3cd8))
* **deps:** bump the npm group with 24 updates ([#201](https://github.com/trybun/trybun/issues/201)) ([451204c](https://github.com/trybun/trybun/commit/451204c38cea66536325676523a1a5a31c607332))
* **deps:** update keycloak/keycloak 26.8.1 to the rebuilt image digest ([#199](https://github.com/trybun/trybun/issues/199)) ([c4f101f](https://github.com/trybun/trybun/commit/c4f101fa024d052b26a68c159dc11e5c82d0722a))
* **ui:** blue 2 px focus ring that never looks like an error ([#177](https://github.com/trybun/trybun/issues/177)) ([#182](https://github.com/trybun/trybun/issues/182)) ([e54f64b](https://github.com/trybun/trybun/commit/e54f64bea142583545f12ddb4592e664091932a9))
* **ui:** keep the focus ring of the tour sheet actions visible on phones ([#190](https://github.com/trybun/trybun/issues/190)) ([#195](https://github.com/trybun/trybun/issues/195)) ([38040e2](https://github.com/trybun/trybun/commit/38040e2892191a4a931fb01ec0d0b2d6a80fd4b5))
* **ui:** move the product tour tip to the target of each step ([#188](https://github.com/trybun/trybun/issues/188)) ([#189](https://github.com/trybun/trybun/issues/189)) ([7fabab2](https://github.com/trybun/trybun/commit/7fabab2971dc4258ab7683f72f5ca23468598eb5))
* **ui:** show the product tour ring on button targets ([#186](https://github.com/trybun/trybun/issues/186)) ([#187](https://github.com/trybun/trybun/issues/187)) ([86dfe4a](https://github.com/trybun/trybun/commit/86dfe4a454032b525844033af48e0082b2de765f))
* **ui:** show toasts at the top on phones so they never cover a bottom sheet ([#207](https://github.com/trybun/trybun/issues/207)) ([#212](https://github.com/trybun/trybun/issues/212)) ([fed6036](https://github.com/trybun/trybun/commit/fed603695f2e106b024f198c3aca403b321c6a83))
* **web:** balance the header help icon with the account avatar ([#178](https://github.com/trybun/trybun/issues/178)) ([#192](https://github.com/trybun/trybun/issues/192)) ([f94e4ef](https://github.com/trybun/trybun/commit/f94e4ef1692982de8fe701601b3481cfe4173ca3))
* **web:** keep the help button on the first opening of the help menu ([#184](https://github.com/trybun/trybun/issues/184)) ([#185](https://github.com/trybun/trybun/issues/185)) ([817f015](https://github.com/trybun/trybun/commit/817f01587ed913fad43f3612b93f3c0610210457))
* **web:** keep the success message of the first-run wizard ([#176](https://github.com/trybun/trybun/issues/176)) ([#180](https://github.com/trybun/trybun/issues/180)) ([7494f48](https://github.com/trybun/trybun/commit/7494f482f3057e640e9088f0faf64683a0a72a5c))
* **web:** keep the tour ring inside the viewport after scrolling to the target ([#191](https://github.com/trybun/trybun/issues/191)) ([#208](https://github.com/trybun/trybun/issues/208)) ([939b5e6](https://github.com/trybun/trybun/commit/939b5e685470cf16a072edc2903b0928323f2337))
* **web:** keep the tour ring visible at the screen edge on phones ([#196](https://github.com/trybun/trybun/issues/196)) ([#202](https://github.com/trybun/trybun/issues/202)) ([4d46534](https://github.com/trybun/trybun/commit/4d46534589e979e84692260389497662db5ccd21))
* **web:** open the phone tour sheet away from the target it scrolls to ([#209](https://github.com/trybun/trybun/issues/209)) ([#213](https://github.com/trybun/trybun/issues/213)) ([c1e5b7a](https://github.com/trybun/trybun/commit/c1e5b7ae83f08d31e14e5840ab8dc49ee719c8e6))

## [0.3.0](https://github.com/trybun/trybun/compare/v0.2.1...v0.3.0) (2026-11-01)


### Added

* add invitations, account deactivation and user settings (S1-03) ([#160](https://github.com/trybun/trybun/issues/160)) ([4f77067](https://github.com/trybun/trybun/commit/4f770672aeb627836e8fdfa36f0dd76bf2045dc9))
* add organizations, e-mail domains and membership (S1-02) ([#149](https://github.com/trybun/trybun/issues/149)) ([9aac4cb](https://github.com/trybun/trybun/commit/9aac4cbc6758cb9ddde6c58d9fc7a855e2ae4999))
* add projects, project membership and archiving (S1-01) ([#134](https://github.com/trybun/trybun/issues/134)) ([2b99739](https://github.com/trybun/trybun/commit/2b99739e2254165111cceb84d9eefe6d6eeacf8e))
* share the overflow fade and name empty required fields ([#167](https://github.com/trybun/trybun/issues/167)) ([#171](https://github.com/trybun/trybun/issues/171)) ([669ea6f](https://github.com/trybun/trybun/commit/669ea6f06617df87e3421fd71e0ad49841b9a7a6))


### Fixed

* **agents:** ignore the links of the installed om-* skills ([#144](https://github.com/trybun/trybun/issues/144)) ([ee658d1](https://github.com/trybun/trybun/commit/ee658d182de76237cbc963796d3373adb5299861))
* **agents:** keep .ai/skills for project skills and extensions of om-* skills ([#155](https://github.com/trybun/trybun/issues/155)) ([e15f54c](https://github.com/trybun/trybun/commit/e15f54c17ac1cbf7a54c26bdc49081d53d8072d1))
* **agents:** run the test environment as its own Compose project ([#150](https://github.com/trybun/trybun/issues/150)) ([d2969ee](https://github.com/trybun/trybun/commit/d2969ee0df0397f1de38d00f07ec438aa37d6ac9))
* **deploy:** run the local environment as its own Compose project ([#154](https://github.com/trybun/trybun/issues/154)) ([ac943f5](https://github.com/trybun/trybun/commit/ac943f5d064a56175ccab455e504d79546414a33))
* **deploy:** upgrade brotli-libs in the backup image (CVE-2026-111497) ([#170](https://github.com/trybun/trybun/issues/170)) ([15c6674](https://github.com/trybun/trybun/commit/15c6674c0266b36b9d3e6ad8bc323dcc0ac5b9d3)), closes [#164](https://github.com/trybun/trybun/issues/164)
* **deps:** bump @hookform/resolvers from 5.9.2 to 6.0.0 ([#106](https://github.com/trybun/trybun/issues/106)) ([8d94b47](https://github.com/trybun/trybun/commit/8d94b477812fa37a84c21970a6b74107363a238d))
* **deps:** bump the npm group with 10 updates ([#105](https://github.com/trybun/trybun/issues/105)) ([065e839](https://github.com/trybun/trybun/commit/065e839acedd45251ec1a29a363f679a1c7b7581))
* **deps:** update systeminformation to 5.33.16 (GHSA-3f7j-7jwc-fxfj) ([#159](https://github.com/trybun/trybun/issues/159)) ([71cd43f](https://github.com/trybun/trybun/commit/71cd43f78d10cad0e61dd53fd8f9cfab72dcc26a))
* polish the invitations, accounts and settings UI ([#161](https://github.com/trybun/trybun/issues/161)) ([#166](https://github.com/trybun/trybun/issues/166)) ([9132fba](https://github.com/trybun/trybun/commit/9132fba59e42d51d8c4ec31f0103120c0eeebb29))
* **ui:** keep dialog titles within a phone and outline buttons readable on coloured surfaces ([#151](https://github.com/trybun/trybun/issues/151)) ([aa5fd44](https://github.com/trybun/trybun/commit/aa5fd44e3d24c1834947824f128219c567e450b9))
* **ui:** show toasts above dialogs and bottom sheets ([#172](https://github.com/trybun/trybun/issues/172)) ([#174](https://github.com/trybun/trybun/issues/174)) ([3e2dda9](https://github.com/trybun/trybun/commit/3e2dda95381f9da5cc0cba56e8b4dda37497bab8))
* **web:** mount the toast region only in the project views ([#136](https://github.com/trybun/trybun/issues/136)) ([a8468d1](https://github.com/trybun/trybun/commit/a8468d16e3029897d08664320609cb6b1d6ec5d8))
* **web:** return to the opened page after the sign-in ([#138](https://github.com/trybun/trybun/issues/138)) ([#141](https://github.com/trybun/trybun/issues/141)) ([b81215d](https://github.com/trybun/trybun/commit/b81215d7f6109ca2d451a72f8d78c9e3372af008))
* **web:** show the Trybun header on the first-run wizard ([#168](https://github.com/trybun/trybun/issues/168)) ([#175](https://github.com/trybun/trybun/issues/175)) ([0f3d9f8](https://github.com/trybun/trybun/commit/0f3d9f82b21dcbd6c31fe5a8b817891cdc4c5d4e))

## [0.2.1](https://github.com/trybun/trybun/compare/v0.2.0...v0.2.1) (2026-10-26)


### Fixed

* **deploy:** release the backup lock after the daily backup ([#103](https://github.com/trybun/trybun/issues/103)) ([3396743](https://github.com/trybun/trybun/commit/3396743378eda2ef10110b0a95c917fd21338f41))

## [0.2.0](https://github.com/trybun/trybun/compare/v0.1.2...v0.2.0) (2026-10-25)


### Added

* **deploy:** add the uninstall command of the deployment package ([#102](https://github.com/trybun/trybun/issues/102)) ([c0297cf](https://github.com/trybun/trybun/commit/c0297cfe3d63b4a8fbee33e153e890e8e1a206f7))


### Fixed

* **deploy:** stop the installation when data of an earlier one exists ([#99](https://github.com/trybun/trybun/issues/99)) ([836f73d](https://github.com/trybun/trybun/commit/836f73d7d9a0c559d20489184e719829e6f1729f))

## [0.1.2](https://github.com/trybun/trybun/compare/v0.1.1...v0.1.2) (2026-10-25)


### Fixed

* **server:** start the setup-token command with the logging module ([#96](https://github.com/trybun/trybun/issues/96)) ([9930a58](https://github.com/trybun/trybun/commit/9930a58a7d0a832c4896abaaa5b2a3adc52d78f3))

## [0.1.1](https://github.com/trybun/trybun/compare/v0.1.0...v0.1.1) (2026-10-25)


### Fixed

* **ci:** run the release jobs after a skipped job before prepare ([#94](https://github.com/trybun/trybun/issues/94)) ([00cec3d](https://github.com/trybun/trybun/commit/00cec3d26a628a8ae738071b5608b56206027b92))

## 0.1.0 (2026-10-25)


### Added

* add error handling and the observability baseline (S0-17) ([#65](https://github.com/trybun/trybun/issues/65)) ([1febc86](https://github.com/trybun/trybun/commit/1febc8664a3cbcfc2738dce76f9e37a2c1e5b158))
* add the application shell, the BFF proxy and the E2E set-up (S0-08) ([#66](https://github.com/trybun/trybun/issues/66)) ([3b3f2a2](https://github.com/trybun/trybun/commit/3b3f2a26b74875ce620c8f863d87afd65d2f3bea))
* add the install script, the first-run wizard and the Administrator panel (S0-12) ([#80](https://github.com/trybun/trybun/issues/80)) ([d27d4c6](https://github.com/trybun/trybun/commit/d27d4c6b93f661430359619f17dc2b6de81bbaf1))
* add the internationalization infrastructure (S0-06) ([#62](https://github.com/trybun/trybun/issues/62)) ([9cc2218](https://github.com/trybun/trybun/commit/9cc22182f43f179b6f5d872b44e6295b3763f92b)), closes [#30](https://github.com/trybun/trybun/issues/30)
* add the Keycloak realm configuration and the sign-in with Auth.js (S0-05) ([#45](https://github.com/trybun/trybun/issues/45)) ([746a44f](https://github.com/trybun/trybun/commit/746a44f87b4d035eb7ec635ee566cdcd11d02d39))
* add the password policy of the sign-in (S0-20) ([#84](https://github.com/trybun/trybun/issues/84)) ([e0281ea](https://github.com/trybun/trybun/commit/e0281ea38db9a4ea5d7af386d43227f6b87bf9d4))
* add the product tour infrastructure and the First login tour (S0-10) ([#69](https://github.com/trybun/trybun/issues/69)) ([2960e54](https://github.com/trybun/trybun/commit/2960e54ef9d1909e14e52101c60db8b4c5f8028a))
* add the release pipeline with image scan, SBOM and deployment package (S0-11) ([#70](https://github.com/trybun/trybun/issues/70)) ([0992715](https://github.com/trybun/trybun/commit/09927159f5fbb453513ee6a992892a6d878f5785))
* add the security baseline (S0-14) ([#86](https://github.com/trybun/trybun/issues/86)) ([545ecdd](https://github.com/trybun/trybun/commit/545ecdded8bd8d3322a98b37a5ef46e2d9964cbe))
* add the update, backup and restore commands and the backup service (S0-13) ([#85](https://github.com/trybun/trybun/issues/85)) ([f2034cc](https://github.com/trybun/trybun/commit/f2034cc047a62a2c9b00bb593d2c9eb2d0cf779f))
* **deploy:** add Docker Compose for development and production (S0-03) ([#43](https://github.com/trybun/trybun/issues/43)) ([c9a3157](https://github.com/trybun/trybun/commit/c9a3157b43af2edff23abeab73f18e58bb9577fe)), closes [#27](https://github.com/trybun/trybun/issues/27)
* scaffold the monorepo with the web app, the server and shared packages (S0-01) ([#7](https://github.com/trybun/trybun/issues/7)) ([82e5c0d](https://github.com/trybun/trybun/commit/82e5c0df26d8f56b010e813bbea6dd3f22d2d695))
* **server:** add Prisma, the base schema, the outbox and BullMQ queues (S0-04) ([#44](https://github.com/trybun/trybun/issues/44)) ([38ee0bb](https://github.com/trybun/trybun/commit/38ee0bb5c946edbcf897089ed6b1d622849c6245)), closes [#28](https://github.com/trybun/trybun/issues/28)
* **server:** remove the IP addresses of the audit log after 14 days (S0-21) ([#89](https://github.com/trybun/trybun/issues/89)) ([d416553](https://github.com/trybun/trybun/commit/d4165530d0c2dbcadc1e0f33e201ab9600466ef0)), closes [#87](https://github.com/trybun/trybun/issues/87)
* **ui:** add the component library on shadcn/ui and Base UI (S0-07) ([#64](https://github.com/trybun/trybun/issues/64)) ([50517fa](https://github.com/trybun/trybun/commit/50517fa8f589174940508d6c41afef13d59fe098))
* **web:** add the user documentation and the help viewer (S0-09) ([#67](https://github.com/trybun/trybun/issues/67)) ([a34d5e5](https://github.com/trybun/trybun/commit/a34d5e550d984258688b53d0f92acb72e9be7333))


### Fixed

* **deps:** bump adorsys/keycloak-config-cli from 6.5.1-26.1.0 to 6.5.1-26.5.5 ([#47](https://github.com/trybun/trybun/issues/47)) ([7f5aec4](https://github.com/trybun/trybun/commit/7f5aec4a561494ea3c5d8c89f9f3ca723232304c))
* **deps:** bump bullmq from 6.3.15 to 6.3.16 in the npm group ([#60](https://github.com/trybun/trybun/issues/60)) ([00abd64](https://github.com/trybun/trybun/commit/00abd64f5982ea8a89c324aefa7364c54bb644c9))
* **deps:** Bump the npm group with 7 updates ([70177bc](https://github.com/trybun/trybun/commit/70177bcdd3fdc051bc89c1ea850186d8487d1ccb))
* **deps:** bump the npm group with 7 updates ([#48](https://github.com/trybun/trybun/issues/48)) ([70177bc](https://github.com/trybun/trybun/commit/70177bcdd3fdc051bc89c1ea850186d8487d1ccb))
* **deps:** update body-parser to 2.4.0 (GHSA-27r3-jxmh-p828) ([#55](https://github.com/trybun/trybun/issues/55)) ([f5ad27f](https://github.com/trybun/trybun/commit/f5ad27ff8a89e009f738a6490383e29a0986cffc)), closes [#54](https://github.com/trybun/trybun/issues/54)
* **deps:** update multer to 2.5.0 (GHSA-q7qp-rjg7-q26m) ([#57](https://github.com/trybun/trybun/issues/57)) ([0a8a086](https://github.com/trybun/trybun/commit/0a8a086e8c1b2f7715aacc22e7dd429422a7d10e))
* **deps:** update undici to 8.12.2 (GHSA-xjj6-f33q-929c) ([#58](https://github.com/trybun/trybun/issues/58)) ([fe647b9](https://github.com/trybun/trybun/commit/fe647b9005fb2f3cb21f3dcc566c099dcb4500b2))
* **web:** bring the simulated LCP of the empty shell below the budget ([#74](https://github.com/trybun/trybun/issues/74)) ([f46990d](https://github.com/trybun/trybun/commit/f46990d1098e1fab730d019cfb86c3615fef0509))
* **web:** load the header menus after the first paint of the shell ([#75](https://github.com/trybun/trybun/issues/75)) ([fa0bc18](https://github.com/trybun/trybun/commit/fa0bc181eb55b8812289726c174a30afc0637f3d))
