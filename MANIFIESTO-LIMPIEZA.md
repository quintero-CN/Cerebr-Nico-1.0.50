# Manifiesto de limpieza — PC 1.0.50 L2 (2026-12-05)

## Estado actual

Este ZIP contiene la app limpia. Se excluyeron del paquete 543 archivos de diagnóstico, respaldo, historial y auxiliares; no se incluyen copias activas de parches ni dependencias de desarrollo instaladas. Se reubicaron 20 documentos de referencia. El manifiesto histórico original se restaura porque forma parte del contrato de documentación y sus pruebas.

La afirmación «Nada fue borrado» que aparece más abajo pertenece EXCLUSIVAMENTE al registro histórico de noviembre de 2026: NO describe esta entrega. La antigua papelera no viaja en L2. Los archivos excluidos se identifican aquí por ruta, tamaño y SHA-256 del original; no son restaurables desde este ZIP limpio. Los cambios funcionales de L2 se limitan a la idempotencia del adaptador local. La prueba del ejecutor usa un turno autorizado simulado; no cambia permisos de producción. Se mantienen dos hilos y la política de residencia existente.

## Documentación reubicada

| Origen | Destino |
|---|---|
| `CEREBRONICO-GITHUB.md` | `documentacion/referencia-app/CEREBRONICO-GITHUB.md` |
| `CLAUSULAS-DE-ADJUNTO.md` | `documentacion/referencia-app/CLAUSULAS-DE-ADJUNTO.md` |
| `DISENO-PCEREBRO.md` | `documentacion/referencia-app/DISENO-PCEREBRO.md` |
| `ESTADO-ENTREGA-1.0.50.md` | `documentacion/referencia-app/ESTADO-ENTREGA-1.0.50.md` |
| `EVOLUCION-PERFECCION-Y-AUTOMEJORA.md` | `documentacion/referencia-app/EVOLUCION-PERFECCION-Y-AUTOMEJORA.md` |
| `HOJA_DE_RUTA_TRES_COSAS.md` | `documentacion/referencia-app/HOJA_DE_RUTA_TRES_COSAS.md` |
| `INFORME-ENTREGA-1.0.49.md` | `documentacion/referencia-app/INFORME-ENTREGA-1.0.49.md` |
| `INSTRUCCIONES_v1.0.45.txt` | `documentacion/referencia-app/INSTRUCCIONES_v1.0.45.txt` |
| `INSTRUCCIONES_v1.0.46.txt` | `documentacion/referencia-app/INSTRUCCIONES_v1.0.46.txt` |
| `INSTRUCCIONES_v1.0.47.txt` | `documentacion/referencia-app/INSTRUCCIONES_v1.0.47.txt` |
| `INSTRUCCIONES_v1.0.48.txt` | `documentacion/referencia-app/INSTRUCCIONES_v1.0.48.txt` |
| `LEEME-ANDROID.txt` | `documentacion/referencia-app/LEEME-ANDROID.txt` |
| `LEEME-OLLAMA-EDITOR-COMPLETO.txt` | `documentacion/referencia-app/LEEME-OLLAMA-EDITOR-COMPLETO.txt` |
| `LEEME-OPCIONES-1.0.49.md` | `documentacion/referencia-app/LEEME-OPCIONES-1.0.49.md` |
| `LEEME-PCEREBRO.md` | `documentacion/referencia-app/LEEME-PCEREBRO.md` |
| `LEEME-PLAN-PERSISTENTE.txt` | `documentacion/referencia-app/LEEME-PLAN-PERSISTENTE.txt` |
| `PCEREBRO-HIBRIDO-APRENDIZAJE.md` | `documentacion/referencia-app/PCEREBRO-HIBRIDO-APRENDIZAJE.md` |
| `SKILL_CEREBRONICO-CREADOR.md` | `documentacion/referencia-app/SKILL_CEREBRONICO-CREADOR.md` |
| `SKILL_CEREBRONICO-REFORMADOR.md` | `documentacion/referencia-app/SKILL_CEREBRONICO-REFORMADOR.md` |
| `SKILL_CEREBRONICO-WEB-QA.md` | `documentacion/referencia-app/SKILL_CEREBRONICO-WEB-QA.md` |

## Archivos excluidos del ZIP limpio

| Ruta original | Bytes | SHA-256 original |
|---|---:|---|
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/comparacion-base.json` | 188 | `c998cd40892ce9c38d9b5c9e5d418cc9ccad082fbdc50bd302f76adce513b441` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/entorno.json` | 3929 | `115382776de9f4f233fff687761c99b0b99cfbe32bed44ba2ef51b4beaf8663d` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/extracto__server.ts.txt` | 14500 | `820fb831b58fcc3c12db41ce9069df646d2ccbe8525dd3a3b961a0b92609d6f0` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/extracto__src__App.tsx.txt` | 3829 | `e52234e6c77d050474e29950ebe7f476342ea9b2650c7d9acb61982d72fb0502` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/extracto__src__utils__engine.ts.txt` | 3580 | `81ed379647dc359914add10fc63830a723fecef3e69de3375c01f8419bf8ee30` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/final.json` | 477 | `8b3799a3d03532a4f41f559e328aeb44e5be8f0b29aa5b8d71ffd9a0ca7b1bf0` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__iniciar_todo_windows.bat.txt` | 39718 | `417ebad45e934fdc38f8f721c5a64d223b2d74c4eb583c4475268e812f36e826` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__package.json.txt` | 8948 | `6eb7b59ab0917b4723d7c3f137a89a425ccc6160236f1116e2799349dd11e802` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__colaLocal.ts.txt` | 2421 | `c69dbde7029f3756396c10db1dc5ebc5c0f8cbfa64c1703149cc341fd0b36c7e` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__inferenciaLocal.ts.txt` | 6600 | `83ddf1c2314d434a3d945e4add94e2ba9557854daee08616b44f097fc10c5804` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__ollamaActividad.ts.txt` | 1851 | `e25dad70de9c3f655e1ff073830091adb23ae69ce47717bd0afc37a0f23e5009` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__ollamaBajoConsumo.ts.txt` | 8696 | `b4fb9e27ed961a1da52e64b61ced95a98ae0e998cc429fd16524774a729c105e` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__pcerebro.ts.txt` | 9370 | `4d5adf1dc668a7033a2f63b26e00f68536551914f577276cb3d737d1b04f5496` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__pcerebroCerebro.ts.txt` | 20501 | `8a9720141da7a791b4079496033f939baa817c4d9c823128e67749cc66ccbeee` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__pcerebroControl.ts.txt` | 5707 | `38b47d8ec405c1df4d37da9c70773ef51c2a832b2e20833ae8760d389806e395` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__server__perfilLocal.ts.txt` | 12202 | `83240b791a755a559892ba0279e15c3504ba73ce849561cbeceeb9f8537ffc18` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__src__engine__ejecucionFantasma.ts.txt` | 8659 | `e1fbb99408894ba14c43a06d11e72aa08787784aac28d788f984c38bc20f8f53` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/fuente__src__engine__modelTiers.ts.txt` | 60444 | `15c8794d52f790ad719a754ed8b05ec1fff0a3d5768dcb53a4ccf98ac157dabb` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/hashes-actuales.json` | 3682 | `e0464a1c9b9b0a5b15a44e8a3a4aacd78e28dc8c71b1c54228bdad71f63a4419` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/modelo-actual.json` | 16072 | `6456e1d3af1f0f043928b0682d26f346cd849cd64198bdca35a808fdfc3911ec` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/muestras.jsonl` | 727815 | `724a439d4115c56058e22ff9a44e08bfb59c089b00dd242ab9ceb4db2cc70bfb` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/ollama-filtrado__app-1.log.txt` | 680 | `8970aadef5a2b78bfc7e96589147df9ed29583dee195fa31687f85c40b4639a2` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/ollama-filtrado__app.log.txt` | 1701 | `806a0cbe898ce8cfb92b812f006d6b9e52d83771358e42acdc02b919a1bda1ef` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/ollama-filtrado__server-1.log.txt` | 103978 | `e8d864bf6a343e17bc46aa4776a444ff50fb1b008115d419f8a21c188453463b` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/ollama-filtrado__server.log.txt` | 86102 | `7295d0350efc094c4e21a5015800e60b30276d217c29cd4ebebf6ee8cb9c01e5` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716/version.json` | 111 | `985ffc350dab344aca973a39155309bf35d2fa89d4c198204c8a80a67f8a6053` |
| `.cerebronico/diagnosticos/CHAT-OFF-20261205-001716.zip` | 121184 | `f61dcff1d9be0643ff20bb24deba99039c76bd099ab2ad3bc16c55eda433dea6` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-04-16-139Z/BASE-APLICADA.txt` | 160 | `704647c6f89ce630f7c60941ba69588ec95bdac279cf3ed5ec207f5414e8268c` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-04-16-139Z/BUILD.txt` | 2186 | `b859022a53dbf747ef08bc4c786c0179139aff2068aa1c5bc8885a88ceec9327` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-04-16-139Z/DOS-SUITES.txt` | 3204 | `af32d42236cec763088c0daf749fedc20d0b4be2ef2415cbb747d75f81a68b96` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-04-16-139Z/LINT.txt` | 160 | `78989fe3c16266f481bf146752bb1044adabbc6f105459ed42943b4cf8f0358e` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-04-16-139Z/RESUMEN.json` | 829 | `956d6654f2fc7a70c7d57489d2e3bbda9a782ebd01dcf306ae7824b57b854986` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-04-16-139Z/VALIDAR.txt` | 222443 | `d6d83a65f773e1b29c5a713c2a3c3c9920aa0ca4c334d4e30415480781dc6f18` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-51-59-915Z/BASE-APLICADA.txt` | 163 | `5113ae92046713982cb9620617273079118ad8b796a97ca2d7f6b2edf5a01403` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-51-59-915Z/DOS-SUITES.txt` | 3750 | `56699aee98d3328458256d0905d5097df4f4fa8e16a541ff4e76ce93a87f3e5e` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-51-59-915Z/VALIDAR.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-52-47-886Z/BASE-APLICADA.txt` | 163 | `5113ae92046713982cb9620617273079118ad8b796a97ca2d7f6b2edf5a01403` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-52-47-886Z/BUILD.txt` | 2242 | `c3c16f02cbde3df5d95c5c8010d5bb0c433d3f3332a402528a701de3cb6716cd` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-52-47-886Z/DOS-SUITES.txt` | 3757 | `72d5a0239203cada5d643efe1d6bc372d34a6bf692d007b69340c20aaa9f7ce6` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-52-47-886Z/LINT.txt` | 160 | `78989fe3c16266f481bf146752bb1044adabbc6f105459ed42943b4cf8f0358e` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-52-47-886Z/RESUMEN.json` | 829 | `9fe764bedd68d03d0a6efd2473f6595827b6a372355c09a7ca66e63c30abd7ce` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T00-52-47-886Z/VALIDAR.txt` | 222443 | `fc1ef2f71f5ee39e5ce8bd575abc14a27166ba35807de9d15da63c4cd16afeb6` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-41-02-151Z/BASE-APLICADA.txt` | 163 | `5113ae92046713982cb9620617273079118ad8b796a97ca2d7f6b2edf5a01403` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-41-02-151Z/DOS-SUITES.txt` | 3752 | `f30393fcb10d18dba028ce3fae5e45c0323d23af8c73710caad73773dfa36a71` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-48-10-964Z/BASE-APLICADA.txt` | 164 | `d1cfec00c47e8f6c9c0ba5d2156cfbd42f5d5e40933ff9af3bf3ee32d05c6f0a` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-48-10-964Z/BUILD.txt` | 2243 | `034abf59d989a76fa7f66f14b8422d1f573de837ed8459c12450bda3e2e3f34e` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-48-10-964Z/DOS-SUITES.txt` | 5348 | `0202b36d0c971a94c864d7c29c12eeda8d9d2bc557a4226c5cafed1231daee6e` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-48-10-964Z/LINT.txt` | 160 | `78989fe3c16266f481bf146752bb1044adabbc6f105459ed42943b4cf8f0358e` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-48-10-964Z/RESUMEN.json` | 868 | `23af02bb3b0b4ce4b7c6a4de2f59c11ec788df00aab0e6cfda381a61048be282` |
| `.cerebronico/diagnosticos/EVO-TOTAL-2026-12-05T01-48-10-964Z/VALIDAR.txt` | 130663 | `155d6a5d55e10c7d7f61140174ae2ab529a4488c0f2d9b00742dc93982f36ecf` |
| `.cerebronico/diagnosticos/HILOS2-2026-12-05T04-29-46-001Z/RESULTADO-HILOS2.json` | 5304 | `63a326acc155b11445622cb38b0a70e360cce1e5123b81424386f60b06356f3f` |
| `.cerebronico/diagnosticos/diagnosticos.zip` | 246055 | `497096e70542e501a51a192f5af1e7935eaee01d9fa29bc338d069a5dbd29efb` |
| `.cerebronico/respaldo-espera-manual-1050/estado.json` | 8421 | `62cc8b12749d5402426a1db4dece517ff2677ead0039bb9e0bf74bc7e58ba062` |
| `.cerebronico/respaldo-espera-manual-1050/originales/scripts/validar.mjs` | 251655 | `a0c32aab32b9eed41b0297fc42c0a57d48ddc31530311639cb5e68d3868e06ce` |
| `.cerebronico/respaldo-espera-manual-1050/originales/server/inferenciaLocal.ts` | 6495 | `10e5a20a5b1c5b768b45213608073ea050db1e8f6b025feddd4b4388f1ac6e7d` |
| `.cerebronico/respaldo-espera-manual-1050/originales/server/perfilLocal.ts` | 11966 | `2a070f28422e548a452475a71374ed04e67912d2ca65f3680c7c6e4ae1e7108e` |
| `.cerebronico/respaldo-espera-manual-1050/originales/server/routers/telemetria.ts` | 17556 | `1e2962c89d61d612b779e6081521bc4d38c4a7ad9a1f90440b22618bd2f1848e` |
| `.cerebronico/respaldo-espera-manual-1050/originales/server/streamContext.ts` | 22275 | `b6d5fba4e91df20b98c07aa9e96e9d227262a1853b6e6e716b24facc4daeee9d` |
| `.cerebronico/respaldo-espera-manual-1050/originales/server.ts` | 658217 | `0298bd1bd033be97e165c667edeee77ca471f7841547d71b10e352ad59368741` |
| `.cerebronico/respaldo-espera-manual-1050/originales/src/App.tsx` | 354087 | `79350f54891e6e9b047da279826c2028bf0b87190bf2a5f8cef3d31ffeb53148` |
| `.cerebronico/respaldo-espera-manual-1050/originales/src/components/ChatCenter.tsx` | 176506 | `0d50cbdd6e8b28981fc32618bbd89e9b87ca3e8dae095e11c46e8548850c84cc` |
| `.cerebronico/respaldo-espera-manual-1050/originales/src/components/LeftSidebar.tsx` | 36618 | `4f10d0ecb27f369a464afac252d413bca2a01970a745605df2bce24ca7447287` |
| `.cerebronico/respaldo-espera-manual-1050/originales/src/components/ModelSelectorModal.tsx` | 69844 | `4f0944cd5b7f791dd302f82ac10e737f9921f0cff198375dd8c3c8a89a522520` |
| `.cerebronico/respaldo-espera-manual-1050/originales/src/engine/superPrompt.ts` | 23824 | `91f2fc95841303b973d1e0ec222b2f3f7bb41691c53c1df8fc6c7113b8f5c7b7` |
| `.cerebronico/respaldo-espera-manual-1050/originales/src/utils/engine.ts` | 53875 | `52a38a997eff76a4d3b72b1f01aca7279e13946b786aba160e8d418a592836c1` |
| `.cerebronico/respaldo-espera-manual-1050/originales/tests/esperaNube.test.ts` | 14856 | `9532a478ef6d30a27935782d35e3911e3de02d7babac85217623bab28852469b` |
| `.cerebronico/respaldo-evo-total-c1/0.bak` | 7060 | `20a01d75b83a108206776ae9b3adecc49c32cbe578c823338995e1e836f968f6` |
| `.cerebronico/respaldo-evo-total-c1/1.bak` | 5487 | `5ad682785b2ea6eedea4fa9500f6178de593c1fd2873505bd66432839c0e2146` |
| `.cerebronico/respaldo-evo-total-c1/5.bak` | 253424 | `6bac19a98ebb4db1805b910c94b9ac8301ffd92c2e84a494d2b64dc7e42d6ac5` |
| `.cerebronico/respaldo-evo-total-c1/estado.json` | 1098 | `6ade9b53ce38bc3190a285b9982a30c7df3bb790bf0af4f51a0e7efc7a52cea6` |
| `.cerebronico/respaldo-evo-total-c2/0.bak` | 13532 | `0197a28090e285799e439a5e9d392e6d2a456b2e2b65e9e730569dc034051020` |
| `.cerebronico/respaldo-evo-total-c2/1.bak` | 15186 | `e7929961da899c3a12f754b6abb605a751f9a2bd92e21f9007029f2a1864f77b` |
| `.cerebronico/respaldo-evo-total-c2/2.bak` | 2429 | `2880dd8478f13b190084b4db68f2cf22f5be3385734ea41f028ae1ddd63efa2e` |
| `.cerebronico/respaldo-evo-total-c2/estado.json` | 807 | `484f30c93fee500be858dc8430d40341f1cc8246db785a69faf855b89e908839` |
| `.cerebronico/respaldo-evo-total-c3/0.bak` | 13872 | `cabee594eaee92f986dd2213ee107d5b7c3058dbf3ca9fa4a55e7b43956fa812` |
| `.cerebronico/respaldo-evo-total-c3/1.bak` | 8121 | `e0feb906413cf773c24a305c83f62a562f51dc63b0c1e145f885f2a30ebee56b` |
| `.cerebronico/respaldo-evo-total-c3/2.bak` | 18095 | `dbbf95b999a0e710c3487e8dc2435a2819603257308d7c4c12d8de28e4166557` |
| `.cerebronico/respaldo-evo-total-c3/3.bak` | 2267 | `13d4ff5810975eae4930fa9dfdccd1878b4d9285f09d81959a18024891d90c66` |
| `.cerebronico/respaldo-evo-total-c3/4.bak` | 2582 | `e325e7b22cb65cdd3085fd7828fc1746798637952c308c4b57cb3ba8ac6fa3c6` |
| `.cerebronico/respaldo-evo-total-c3/estado.json` | 1255 | `57b8a1ddbc8fe35b7969a72fedc6969de99eb404c15f8ac46d1df603440a468c` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/estado.json` | 21026 | `a3e5623d07d31e6825635755de6da53c8670f6169f5ef024db7a6079426ade97` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/agent_bridge_5000.py` | 62053 | `7743c4edd1ff35d4f9090dada2e90cba34ec78253e278ff192afc9fe5eb6a9f6` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/iniciar_todo_windows.bat` | 39659 | `615212b254f951afc5bfecd1745c98b2432cf75e9a9b26f86570fc2e339e6999` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/scripts/validar.mjs` | 251311 | `575d51f43081087a5903e8973980a9a14fca7d04ef7d860194e53bbeddae7b5a` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/cicloOpenAICompat.ts` | 58126 | `fbc0850f6561063b91e3af933efda5ebc7163a1c26cf23d7e828e9dee78ed91f` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/fetchCloud.ts` | 10198 | `9034a5928080e5865b4f1036b6a3032006df776cbb5c2f30f21a85e0db38ecd3` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/herramientasRutas.ts` | 5901 | `14c4bdb926ce96af38f8893bf120baddb13e78df617acc227ef8664e035e1191` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/inferenciaLocal.ts` | 6038 | `c2e8ae0554e6f951693bc66e5aa83ac4a344b97e0cae228285e8ddc096b5d5fe` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/ollamaAutenticado.ts` | 847 | `f76eeb2fa762b72c5aa6ddb5db46b3456645d1c5679493eaa3604b443999dce4` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/perfilLocal.ts` | 11360 | `f35976d8bace3eefcc587fd8f1198bd6d783c632e004d2d63bb037780595701c` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/proyectoRegistro.ts` | 14083 | `3c7fbf5c102e265a7e45ab6d9b606e248e6b961777ae7128ea3afac46c5525ce` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/quickParser.ts` | 14782 | `02a8ba21d64ccb83ce43e4a62c28a69e87be372d76ee1a7c8ff20e17756b8fba` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/routers/carpetaProyecto.ts` | 19871 | `89558ecb865f0d2574caf30ced28875d4633e0a0db44415ad3c29f3ab505883d` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/routers/embedderCerebro.ts` | 27617 | `acd0825e986290a27b2705da5bfe86fbedc8f7f72bc4fc43ff1f4637470e2bb0` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server/streamContext.ts` | 21778 | `44caaa7415aa9d5a6ccd6235fe45be8952b102d3c249c850024fa487dd4d2e8f` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/server.ts` | 656572 | `1566c134e038be7974b9ec6d7b6841983891acdaad33ad05545959d70522bccd` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/src/App.tsx` | 351350 | `89e6abcc93224c1e69d2ad430605fd3bef6fe12d997d8a70e49264bad0e20601` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/src/components/Header.tsx` | 63020 | `84f5fe1b0750dff6a0e9d4c779d18a9e9859b0c502ebf3791a6621beb4a09afd` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/src/components/PanelEmbedder.tsx` | 10152 | `e3db216ece15f651e1070f12084a8dd4bea7ac32d9b2d5082e5397008865d7cc` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/src/engine/embedderLocal.ts` | 5140 | `96aed4000275da6c06b2b8ba2e180760c9a746b609e9aaecfeb23be861829c1b` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/src/utils/engine.ts` | 53642 | `ac42eab943a94fa939505d8d5c20bc5229cb36be77e6f28d4bd0d54e8385f15e` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/arranquePuertos.test.ts` | 8908 | `091aebe97db14764cb12f070cf583566ceaa0c52982f8ea575ba951823737ccf` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/atascoSandbox.test.ts` | 7780 | `1b98640d2aa7707a7aa20ef7db658530406d94d09fab6f19ad76bd45e0aad963` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/atribucionModelo1050.test.ts` | 5354 | `abfc5e3e097fa2ef85f838149b3fc805d2fb9c127aab10e6c19e0662afd8d5d7` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/bajoConsumo.test.ts` | 20795 | `27789d56f6144278fa16df4f1093eb95c884e2785176392d31c99f187a96e3ee` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/cabeceraModoSinIdiomas1050.test.tsx` | 4727 | `42b5c5ffc30a2c5f9dcf73329f6bf5b278226e5c791a3d692f64e8ba7db3bfcf` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/creadorWeb.test.ts` | 46993 | `be2a41bd713c1ecb3537e0866fe9d652a7203765ff4cf614dd08634fd450e5eb` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/embedderLocal.test.ts` | 8353 | `2e48b49ee401eaaee85c8139f6fed6240a8b1f0c6e620816822eb8132cef4752` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/herramientasPequenasVacio1050.test.ts` | 6775 | `cde26ee933c17ba31a758f7a93e90cc80c91e25f4a782ab4f3b3d3dd6e2265ec` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/opcionesInterfaz.test.ts` | 3405 | `b6054f8b1214aef8691b9bf063148d04fa2402c5eede6ef76bde8bfcc53ff209` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/perfilLocal1050.test.ts` | 13728 | `84e1b3ecccf8c72c2db73d65be996984c2e9b7d5f760d729aee90371d50ea8bb` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/respuestaDirectaLocal1050.test.ts` | 7567 | `248bb724ed94b76faa1778dd98fe3cb1ad7d01e4c509a7b9467f2dde9b942756` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/techoContexto.test.ts` | 17032 | `ca95381467028a0ef135cf275104074cf4a384e69bb32217a31a956873a2d915` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/tests/trabajoNuevo1050.test.ts` | 6402 | `ed9ae81b4871ebac0f45858fd9ad54f56aa3be998ac96ff303a00d74c54e3b77` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/vendor/hindsight-agent-sdk/dist/index.d.ts` | 1380 | `15ab3e037b4f9829934352da693d1c468e381fbb2297ee23a833e66dbbba423a` |
| `.cerebronico/respaldo-pcerebro-r31r4-raiz/originales/vendor/hindsight-agent-sdk/dist/index.js` | 14788 | `4cdcb959657214935401ecd824b7622a8493a674fab081e06ad51a23626023fc` |
| `.cerebronico/respaldo-r31/estado.json` | 570 | `c9d9027678fc0a3af71c686184d0d1baaa649712ab26a94dbe04d884eb7eb885` |
| `.cerebronico/respaldo-r31/herramientasSesion.ts` | 3410 | `2cf6a68175960fd205992c88ecca62f908b540b26e1d285d246d6e83d626faed` |
| `.cerebronico/respaldo-r31/ollamaCompatTools.test.ts` | 3726 | `24e5c243539995137c8d4638050a663a4abe46b1bddec867040a4a1ca0217596` |
| `.cerebronico/respaldo-r31/server.ts` | 654995 | `1c80e9f533835efd89f0157a42b901791b03a354543c1a04efeb1a96be8394ff` |
| `.parches/CHAT-PC-R1/src/App.tsx` | 355073 | `8808bb1a87e50fed12505da1aa2385467e9aa462113e6a4c2157b98af75ee08b` |
| `.parches/CHAT-PC-R1/src/components/ChatCenter.tsx` | 176931 | `f77de07af6aca674ca8fe61625e1b5c2d7299ea3b679c9c434e92a5cccc10abf` |
| `.parches/CHAT-PC-R2/respaldo.json` | 248 | `001c17a924db59ae2b2ace852d5571b193d62f7e93ad52fce330820e1e3ef1ee` |
| `.parches/CHAT-PC-R2/src/App.tsx` | 354837 | `d119303dd8fb3b635abcdc0e624a1890c579b937916c041af471483d399896ca` |
| `.parches/CHAT-PC-R2/src/components/ChatCenter.tsx` | 176863 | `2a467eda5f5173f0d3c9e8140d1895be54926d0571897c3f8876f326786b89c0` |
| `.parches/CORRECCION-R3b/REGISTRO.json` | 1025 | `01cf76dcf8039cb62750334b33b62935a5292556dd62c7c6da531ae10b7e2770` |
| `.parches/CORRECCION-R3b/originales/server/trabajoFondo.ts` | 9387 | `d2eeeec365cbdc6700592cd03573b106e9bc44592f4b6c6194469b8b40cbbcc6` |
| `.parches/CORRECCION-R3b/originales/server.ts` | 662786 | `c22a20d9a94ab9cda12dde0bdefbf683901be39317277a9d7b83f9fecf06ffcd` |
| `.parches/CORRECCION-R3b/originales/src/App.tsx` | 357566 | `a70aded6f64dd87c4131c18fbaac36a85e131b397f1469db8d437f3afb2c4ab7` |
| `.parches/CORRECCION-R3b/originales/src/engine/colaFondo.ts` | 1780 | `152c12cf1e4b627b8813ed22d513c98e0453e816408596199df582ce23f814fe` |
| `.parches/CORRECCION-R3b/originales/tests/colaFondo.test.ts` | 5430 | `ffa70bfd6a491eebb10a74e5a5f1b256b2c869a1f23bce813cf5124dbadac0a3` |
| `.parches/CORRECCION-R3c/REGISTRO.json` | 418 | `15f7300f37b10bc0d26504e034ab8482b36c8bfa10d3926c3c392177404022ed` |
| `.parches/CORRECCION-R3c/originales/scripts/validar.mjs` | 252235 | `82ec3adade628df065efe3f5567bf2cc01e2a99da7e09659d4264e2a6f4a9dfc` |
| `.parches/CORRECCION-R3c/originales/tests/colaFondo.test.ts` | 5532 | `76d7d59de104fb3e014b67f36236c4200b07a765ed6a76676c54d40c45b9ab9a` |
| `.parches/GENERAL-R3/REGISTRO.json` | 1973 | `f37829532e9246004488f5785abfc82724cc4a56185f43efb3b76a80c083dc47` |
| `.parches/GENERAL-R3/originales/server/pcerebroControl.ts` | 3797 | `19fc96ba5e10df08e1eb46a49a8ebb92cf85fb16ecf2bbc59251136f90846b94` |
| `.parches/GENERAL-R3/originales/server.ts` | 663835 | `16be1755bb76b328f02f159e581f392aad97e40af384267ebf4598349f5b1e57` |
| `.parches/GENERAL-R3/originales/src/App.tsx` | 354832 | `563f59460bae176f6cfe38ee7d6fb2376a6eb68eaf22d30cba6c1ea3d137facf` |
| `.parches/GENERAL-R3/originales/src/components/ChatCenter.tsx` | 176864 | `447af88e703eb12079d382ba32d147d0f967d970f52f6ba16bd383a69447acc6` |
| `.parches/GENERAL-R3/originales/src/types.ts` | 8373 | `2108a8d81179b3d6dcdb9cfe10becb478bd0ef016ee518bba5e9d68d13e6beef` |
| `.parches/GENERAL-R3/originales/src/utils/engine.ts` | 53337 | `291ce7fcd30c3c399b225720cb092fb8596cbd4ee227fad8f7fb0837eba5ab87` |
| `.parches/HILOS2-R1/2026-12-05T04-29-01-034Z/server/inferenciaLocal.ts` | 6600 | `83ddf1c2314d434a3d945e4add94e2ba9557854daee08616b44f097fc10c5804` |
| `.parches/HILOS2-R1/2026-12-05T04-29-01-034Z/src/engine/modelTiers.ts` | 60444 | `15c8794d52f790ad719a754ed8b05ec1fff0a3d5768dcb53a4ccf98ac157dabb` |
| `.parches/PC-CAPACIDADES-R1/server/pcerebro.ts` | 6131 | `b03ee2489c89da2c6bfd6ff4e85382b18dec86bb2575a0154e7544c441a6e1a0` |
| `.parches/PC-CAPACIDADES-R1/server/quickParser.ts` | 15405 | `0208959261d1f5efe548a935edb11337a08f8099027904ba78e6dcbf39606a59` |
| `.respaldo-pensamiento-1796340140703/REGISTRO.json` | 446 | `3abb0db24bda46e76ace9f7f8407fb70e104569024508d25fb9bf8de389bf48c` |
| `.respaldo-pensamiento-1796340140703/server.ts` | 660738 | `d5e3a0ad4f2d1a30cd4ce14ce0c2d7fd3cf2fcc59031d30d778d1d3d059e6984` |
| `.respaldo-pensamiento-1796340140703/src/utils/engine.ts` | 53210 | `9f4f1ba5d9a1ab8808c7f05e9e940578615a09c64283daf7fffade196304630c` |
| `APLICAR-AGENTE-BASE-REAL.cjs` | 5617 | `dc424b9bec883dc25858f1e686351b0deed6ea1edf360cdd7a90723046786779` |
| `APLICAR-CHAT-PC-R2.cjs` | 2867 | `2b9043724d7954a95218c5091494fd10e132d7d9ee2fcb8d6aa6ba7146178701` |
| `APLICAR-CHAT-PC.cjs` | 2602 | `8945f2d2c99b6e335464f36a13c75c9093d3d241a64ce8e00c30cb47cff2df8b` |
| `APLICAR-CORRECCION-R3b.bat` | 684 | `db37749663583347a4df76b319f620d8f52af91fbd7524409a1d0833f59504d3` |
| `APLICAR-CORRECCION-R3b.cjs` | 4182 | `9b0be9c9f6d02711791102f32f5bd7724a1b4c23ac2ae17f159cb31952f1de1c` |
| `APLICAR-GENERAL-R3.bat` | 699 | `6165a3428ab63537dfdd540b9067f3b675a9b73884b2eb5f7cbd18798c802cd5` |
| `APLICAR-GENERAL-R3.cjs` | 3904 | `01b5d8dbca8f521075f10247607a174eece3a9a84c708b16c29717ba67272e8b` |
| `APLICAR-PARCHE.cmd` | 1384 | `466173c1137ae1c75f0813e18a1f266a9193e3a157df562a63dbc322f912cfc6` |
| `APLICAR-PCEREBRO.cmd` | 848 | `59f3982e2c9f8a9eb0049da69c9f13ce7a64fe5474777617cca8e9a332ea2dc2` |
| `APLICAR-PENSAMIENTO.cjs` | 3416 | `df9e366b90e2c7221fb5eea3d24c174788dc9c9d035fb53031b60328993e3737` |
| `APLICAR-R3c.bat` | 496 | `e54725c6b030d5c59a9c285726cf78738693de0aa9355a9583d9e6ef89cf7c4b` |
| `APLICAR-R3c.cjs` | 3913 | `8a244338ee7e37008f09f1a4ed15eae05a0afa313a323c4f1e518e3ed8c22c06` |
| `APLICAR.cmd` | 112 | `8dfda29fded09afc59b8aa0d283bc77f03ce07340e05bc9e28454cea4aa6748c` |
| `ARCHIVOS-PARCHE.txt` | 866 | `f806cfad1e28617e01dd9a666021213ff09cc4f87222be774b3990bb706eb871` |
| `App.tsx` | 354832 | `563f59460bae176f6cfe38ee7d6fb2376a6eb68eaf22d30cba6c1ea3d137facf` |
| `CAMBIO-R3a.md` | 953 | `5c9f5c75ec6a818e21ff51f0b2e355fd25b0a385d46751c5225251d80d714c72` |
| `CAMBIOS-AGENTE-BASE-REAL.json` | 51735 | `a12e878891cae20c22d21102b05ed29005223ee3e564bbd7cd1f6637627a914c` |
| `CAMBIOS.json` | 1855 | `68e8871d3e30fb963f80b9d8fcb88e8192bc451ec71603fa217f80fd6a84f758` |
| `COMPROBACION-CN1050.txt` | 3279 | `dcca074a4cfef6b552ae8a60306bf09e6c803b3621a6586b5b337c3308a44e97` |
| `COMPROBACIONES.txt` | 1422 | `1b1f29ae97bc7feb273174101a9edc93b24734bfd4c6b3c11cf4e70505418e8b` |
| `COMPROBAR-CORRECCION-R3b.bat` | 609 | `a568f3939e6c56603d957a1b2e7a44f0f405c3375d528128bdfb6f613b2d4416` |
| `COMPROBAR-GENERAL-R3.bat` | 625 | `4af386195b7215900222ba38787938a9c6be42fd5a83963c3c1129e2318e1cd6` |
| `COMPROBAR-R3c.bat` | 428 | `8da6f902edcf248a301282242394e283d148c31bcd3cddeae54cd9a65cc046ad` |
| `COMPROBAR-R3c.cjs` | 3301 | `d674c84c39cad61fe8e557c5613b4104466e25d4ab281704d97fc22c7d4b4dd0` |
| `COMPROBAR.cmd` | 123 | `d0b0a6f75ea95ed0d5874a90c9316a9fdbef3c698e5e7477196b669c8036a138` |
| `CONTEXTO-PARA-OTRO-CHAT.md` | 10604 | `5f07d996cbfc7ba82c3da09b963a8733a88f8612bb480c0e7f218137851cf6cb` |
| `ChatCenter.tsx` | 176864 | `447af88e703eb12079d382ba32d147d0f967d970f52f6ba16bd383a69447acc6` |
| `DIAGNOSTICO-CHAT-OFF/ANALISIS-CHAT-OFF.md` | 12104 | `f628c46c2ab4b1c24c34df5d1d026677bfee342051e3c412e657e5c0c9cdc951` |
| `DIAGNOSTICO-CHAT-OFF/App-base-R2.diff` | 5949 | `0bef48a269992ef8e3bd0e57c2afd583a9f1058b473c88e06569da765ba6f3bb` |
| `DIAGNOSTICO-CHAT-OFF/LEEME.md` | 2533 | `430e5ab412d30708f66551fcce73aa6b7614de8b7e68532217de99e94fb5b34f` |
| `DIAGNOSTICO-CHAT-OFF/RECOGER-CHAT-OFF.bat` | 498 | `ad08810f126d1f060198a48eca50ccb8cc7bff7aefc514ef01932bb771e9306f` |
| `DIAGNOSTICO-CHAT-OFF/RECOGER-CHAT-OFF.ps1` | 10487 | `89d73d4c20942c5c87a434c0ee684dc108d79be760d9f9df8e9db96d9ab623d4` |
| `DIAGNOSTICO-CHAT-OFF/comparacion-perfilLocal.ts.diff` | 1566 | `eedfcaf4da15ce36e235233bda2bdd147549965ab9ee103b7ac696d88600a41f` |
| `DIAGNOSTICO-CHAT-OFF/hashes-comparados.json` | 779 | `e76122b8318f51fc57edfc7abe79c795343fad3f86f3aefc84b785447bd3f4df` |
| `DIAGNOSTICO-CHAT-OFF/metricas-historicas.json` | 4254 | `3cb55a8e7f41de93bd044a3ec0d7f84ece1aa78856204e7d9856c820d70245f6` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/BUILD.txt` | 2152 | `62b984bdcc711c0a0a9afbee7a00dcddce317f4f89e687981bb38de5a9f146f9` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/ESTADO.txt` | 33 | `71d6153939c7afc2df51ce049bbb1021346d30188f2e5a4a8583dd3ee7e0c7cb` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/REGRESIONES-R3.txt` | 1178 | `9cb241a0c8ffb54f858b988245908d395654dc6337b7a61fc16e29cb019176a5` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/RESUMEN.json` | 2178 | `bc7879948ca4ab6b1746f70f1658f5df0cae49849d30517d1363143388c4d6db` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/SUITES-INCOMPLETAS.txt` | 70 | `003f921ae876366f77ce462b9c246ffdbd3bb9f6ce7da58804dd5adf673f817c` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/TIPOS.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/VEREDICTO-COMPLETO.txt` | 223608 | `85b00a4f51902e1b56509c2c3f5c002b1f69c33e62d7f334180f3c03c5c8906c` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/autoLlamadoTransporte.test.ts.txt` | 1459 | `38d65332247bba2d8dd17f30e9361bfc06387a50a5f0c0f08021ef1ea2f2e635` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/cabeceraModoSinIdiomas1050.test.tsx.txt` | 686 | `8b15d153676e86f73d5e8483f6e2f7e5840e89937a898b0f05c6af70d0917c8a` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/catalogoContextoR2.test.ts.txt` | 11332 | `95273d171e173b5827f93849a06c20ce305d7c149032f18e6416feb34f91f083` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/colaFondo.test.ts.txt` | 6947 | `8566f59b2940b0e2fe872ebcc3145b0ad806f686cd88dd0efd2c2968485244d6` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/escena3dCableada.test.ts.txt` | 7897 | `1e2adb316bbb24322a9aeb7ab578dd41bd95cf2c2905fbf8f7a75ffc18873d0b` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/esperaManual1050.test.ts.txt` | 660 | `3e38c7e7a75b26f50dea91985fcee9f6df18e3a606802abdcdcb3ecdd5a718b8` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/herramientasPequenasVacio1050.test.ts.txt` | 3659 | `e9887200606f6ad56035c401954ff90811145b8d1d4dd637918dd39c7b1d31d0` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/hojaRutaPersistente1050.test.ts.txt` | 3027 | `742bad435f529dcb8aa2ddb31a846a61eebd0ce28b9bc94ee14281922e82fe06` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/latenciaRam1050.test.ts.txt` | 1390 | `cafefadeed200ba52ef77b396cfd7a233d27cb430e5f4f33de5d5731df25cdaa` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/ollamaCompatTools.test.ts.txt` | 2890 | `4471b372b7272847fce57800172970d3c7c91dae4321ae47635ec4b78cbbf76e` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/pcerebro1050.test.ts.txt` | 1397 | `82d69eef89152b6e57a1c9f4bb09c1ab4ca1c7f795263add15e5816baa355e43` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/perfilLocal1050.test.ts.txt` | 4036 | `d34503c3754ff24c9340c2797d6493438f8ef6e682552f2578014e454a8ba82c` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/permisos.test.ts.txt` | 2387 | `9bef277650fbd023242f5083dfc6cdfea7075c919c7cad7debebb5143c0cff79` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/puertosCableados.test.ts.txt` | 7808 | `d693bde3df9b8f87dad4ee95e9da4384a5e97c3e7e04b073d1be1667e9d4b0e6` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/respuestaDirectaLocal1050.test.ts.txt` | 2778 | `6c278c2757f9628e7107bec244816414de8d11938c1426b2f1fe2eb4e97a0e81` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/trabajoFondo.test.ts.txt` | 2194 | `b2657bf5b91ad1ace8b9aad847b0b18cf2e02013964cdd8bd843609dc3512139` |
| `DIAGNOSTICO-CORRECCION-R3b-2026-12-04T19-47-10-145Z/v1661_buclesYReloj.test.ts.txt` | 2715 | `fbd6de866d5f1e2b9adafa78a6b689803fe0a8fefc0c76e1b6459b97be6baf89` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/BUILD.txt` | 2152 | `4166e8e6612dddd9da01d42da93645325f4ffbce71c2c3090510b7e3a19982fc` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/ESTADO.txt` | 80 | `71ac249bf8e4556ca3c02bb57d65cd79b0647c3985b5fa7cd237ac7871cc4e51` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/PARSER-R3c.txt` | 537 | `59b6c8869764f7a06c35bab58779f9100f7275c141f3464c3584fc424c6a29a4` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/REGRESIONES-R3.txt` | 1178 | `9cb241a0c8ffb54f858b988245908d395654dc6337b7a61fc16e29cb019176a5` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/RESUMEN.json` | 2572 | `821f65c517367968877412e1c02c7d58106405c769fbe81413b85418fad0f5fb` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/SUITES-INCOMPLETAS.txt` | 121 | `8293e133048a3b6d28ac884c168e9bad29f42b4e59af63f0e69acb0711e1db38` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/TIPOS.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/VEREDICTO-COMPLETO.txt` | 221994 | `4f20da2b26a15fa8128bc328e567d447f8c34f7003f8ab5cd78d38305c644be2` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/autoLlamadoTransporte.test.ts.txt` | 1459 | `38d65332247bba2d8dd17f30e9361bfc06387a50a5f0c0f08021ef1ea2f2e635` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/cabeceraModoSinIdiomas1050.test.tsx.txt` | 686 | `8b15d153676e86f73d5e8483f6e2f7e5840e89937a898b0f05c6af70d0917c8a` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/catalogoContextoR2.test.ts.txt` | 11332 | `b1c44f350eeaeb0ffefda2e0c2065a65b6105129b888429e7c60aed32a452976` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/censoSuites.test.mjs.txt` | 88 | `9d976a9cb5b7d3013e104bf7024a7d4d543898640761d4796c35cde49415500e` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/colaFondo.test.ts.txt` | 1229 | `e93923bcfbb834f415288158a851cf2a3945fd9d6cc24d242d128b70c700c515` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/escena3dCableada.test.ts.txt` | 7897 | `1e2adb316bbb24322a9aeb7ab578dd41bd95cf2c2905fbf8f7a75ffc18873d0b` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/esperaManual1050.test.ts.txt` | 660 | `3e38c7e7a75b26f50dea91985fcee9f6df18e3a606802abdcdcb3ecdd5a718b8` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/herramientasPequenasVacio1050.test.ts.txt` | 3659 | `e9887200606f6ad56035c401954ff90811145b8d1d4dd637918dd39c7b1d31d0` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/hojaRutaPersistente1050.test.ts.txt` | 3027 | `742bad435f529dcb8aa2ddb31a846a61eebd0ce28b9bc94ee14281922e82fe06` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/latenciaRam1050.test.ts.txt` | 1390 | `49efc855f64aaaaf3a65f62366f321255544fecf364e9e840a0ed57c5d2d0eeb` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/ollamaCompatTools.test.ts.txt` | 2890 | `40ccfa8ed39d5e82992c467a5fdaa18789951658b35c5fe51115d3af9fa83621` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/pcerebro1050.test.ts.txt` | 1397 | `82d69eef89152b6e57a1c9f4bb09c1ab4ca1c7f795263add15e5816baa355e43` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/perfilLocal1050.test.ts.txt` | 4036 | `b47be1ef3fe1f5bee43eaee3898de978b3ce4844d400082f90e30b3a8e7f8b18` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/permisos.test.ts.txt` | 2387 | `9bef277650fbd023242f5083dfc6cdfea7075c919c7cad7debebb5143c0cff79` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/puertosCableados.test.ts.txt` | 7808 | `d693bde3df9b8f87dad4ee95e9da4384a5e97c3e7e04b073d1be1667e9d4b0e6` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/resiliencia.test.ts.txt` | 2784 | `b3657d29e5cfb5df28f012bdfa2abfed930a6777bcde3aa694935c2badc68782` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/respuestaDirectaLocal1050.test.ts.txt` | 2779 | `a9cf6494a3def00016465e7e4f77223f2a93d37fc5671b04a87aa0c6d66dc267` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/trabajoFondo.test.ts.txt` | 2196 | `16c54ae6db97a0d00dce728dc95908ee1e1f7652b40e34acf83404bcdcafc33e` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/trabajoSeguro.test.ts.txt` | 1732 | `13fd5d77a15653341b42e36e81e2b9d6edaa1605f22bf661986c5b0bcf6efc3f` |
| `DIAGNOSTICO-CORRECCION-R3c-2026-12-04T20-31-56-367Z/v1661_buclesYReloj.test.ts.txt` | 2715 | `fbd6de866d5f1e2b9adafa78a6b689803fe0a8fefc0c76e1b6459b97be6baf89` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/BUILD.txt` | 2096 | `1f03c7232770141da02b01c1ca33c18f49c65ca9115c82d2ae712157c68b36fe` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/ESTADO.txt` | 33 | `71d6153939c7afc2df51ce049bbb1021346d30188f2e5a4a8583dd3ee7e0c7cb` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/REGRESIONES-R3.txt` | 1178 | `9cb241a0c8ffb54f858b988245908d395654dc6337b7a61fc16e29cb019176a5` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/RESUMEN.json` | 1316 | `2d88e12b8866993ba23eda79830e04b9ce7ef2372a03960bb6dce58ac14343eb` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/SUITES-INCOMPLETAS.txt` | 1198 | `cb8061876636fe17ebbf200a43725a33a279277d263b97fd2ed01d67b75d206a` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/TIPOS.txt` | 90 | `8d9dc1fe76565bea46f3122c4a00a6d24c171cd89c1eafe133cebad5d4842932` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/VEREDICTO-COMPLETO.txt` | 226356 | `5fb1b99b8c986b686e98cb975a09f1b46df7ea607edf59a482976aec1dc255b3` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/cabeceraModoSinIdiomas1050.test.tsx.txt` | 686 | `8b15d153676e86f73d5e8483f6e2f7e5840e89937a898b0f05c6af70d0917c8a` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/colaFondo.test.ts.txt` | 6947 | `6a05e58ea88ed51b104f812238881e0a39b73bc545abc43de43d1287b7a1195a` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/escena3dCableada.test.ts.txt` | 7897 | `1e2adb316bbb24322a9aeb7ab578dd41bd95cf2c2905fbf8f7a75ffc18873d0b` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/herramientasPequenasVacio1050.test.ts.txt` | 3659 | `e9887200606f6ad56035c401954ff90811145b8d1d4dd637918dd39c7b1d31d0` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/pcerebro1050.test.ts.txt` | 1397 | `82d69eef89152b6e57a1c9f4bb09c1ab4ca1c7f795263add15e5816baa355e43` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/permisos.test.ts.txt` | 2387 | `9bef277650fbd023242f5083dfc6cdfea7075c919c7cad7debebb5143c0cff79` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/puertosCableados.test.ts.txt` | 7808 | `d693bde3df9b8f87dad4ee95e9da4384a5e97c3e7e04b073d1be1667e9d4b0e6` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/trabajoFondo.test.ts.txt` | 2194 | `b2b9a0e5e98d91112efe6964e5d90162d568d86c186ab984275c1849ed782d1b` |
| `DIAGNOSTICO-GENERAL-R3-2026-12-04T07-08-50-711Z/v1661_buclesYReloj.test.ts.txt` | 2715 | `fbd6de866d5f1e2b9adafa78a6b689803fe0a8fefc0c76e1b6459b97be6baf89` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/EMPAQUETADO.txt` | 1344 | `48901dbe2cb3d6e1d411b6ea417f006ff1bc2c3ba385a52680efdf96d4e9c4cb` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/RESUMEN.txt` | 290 | `e8739cdd9d78d5da25ea56e4643cb28a8e96d1a80d06e54d2c8a7925f904c5ed` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/VEREDICTO-COMPLETO.txt` | 226649 | `8b57f75879d72f08d70083cc7685efd2dea2b654421486862dddbb21423fecba` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/cabeceraModoSinIdiomas1050.test.tsx.txt` | 1307 | `df59310a537c578988516e9df3bb9aa03a5b628e4c40c638aba60042be0355a0` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/herramientasPequenasVacio1050.test.ts.txt` | 3682 | `53ee14e31e0548ef012ccd87941eeba314b9ccb52b28613d6b3b227b3974be4e` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/pcerebro1050.test.ts.txt` | 1528 | `48513694ebf293a9946fbf7c205168ead642d4d1899a5390c3e832aeab31938c` |
| `DIAGNOSTICO-PCEREBRO-9931-12548/v1661_buclesYReloj.test.ts.txt` | 2758 | `84197f9596ef0ec0503c99e34e853b00143c5d78c1b7741e6a8a67b47fdd49e8` |
| `DIAGNOSTICO.md` | 2303 | `a08e4008bf370030f6062de47670a53233a535873950053365e2fd2cb56a4c90` |
| `EVO-PCEREBRO-TOTAL/APLICAR-TOTAL.cmd` | 100 | `494a6ce2901584c85f337153b6fcecc6dc41c2dee30463044e7c8d2d06a59922` |
| `EVO-PCEREBRO-TOTAL/CAMBIOS.diff` | 38142 | `22aeace23274ba0088ac3287b34e9627638f57760cda53fad6234e51a69ace65` |
| `EVO-PCEREBRO-TOTAL/COMPROBAR-TOTAL.cmd` | 102 | `d72add4c596318b133dff4b184c4c6c3d5c22d51eaba34500909d44627ef498f` |
| `EVO-PCEREBRO-TOTAL/LEEME.md` | 6505 | `1932dd2a6ebcc0ddce56695501fd69236da9b35e6fac67d5a4fcff37c1345661` |
| `EVO-PCEREBRO-TOTAL/PRECOMPROBAR-BASE.cmd` | 112 | `0cfd59c2c6e2e731f72698057d7c55c1fd6f93ab708a9d8ad08e7d10964e085f` |
| `EVO-PCEREBRO-TOTAL/QA-APLICADOR.txt` | 760 | `5771a2dc45bd7a6858fabcfbba47f33aa1d5f9df92d68cfcd20030bd8325b663` |
| `EVO-PCEREBRO-TOTAL/QA-BUNDLE-MODULO.txt` | 69 | `b141d7e872752f3ac0cb070763a9a50f655dd7baad6234b9fc21eb9f85c32953` |
| `EVO-PCEREBRO-TOTAL/QA-COMPROBADOR.txt` | 311 | `7bd8c4e02d1e73b9cdf076ad4a72678a667890911e5e2de5402ff27f54f05bc5` |
| `EVO-PCEREBRO-TOTAL/QA-MODULO.txt` | 7244 | `86a0e177c89213012ae09d0af48726413d4bef84d53b370aad1d6cdaf930fd69` |
| `EVO-PCEREBRO-TOTAL/QA-TIPOS-MODULO.txt` | 10 | `c3d4ac2b9a2e9efafe598fd385cd05df3d30625a5685bd1c6e3995655c30b7e4` |
| `EVO-PCEREBRO-TOTAL/REVERTIR-TOTAL.cmd` | 111 | `54ca714e2984910b55be9e53d726168e68c1ed71790ee64cd102040e137cf4e2` |
| `EVO-PCEREBRO-TOTAL/VERIFICACION.json` | 1060 | `9d804c85d8aa7f12ce1f7f3f34d6024be623b93ebf0dbba4a11be1f2df69a1c3` |
| `EVO-PCEREBRO-TOTAL/aplicar-total.mjs` | 7009 | `ed569182c16a8cc6530c563da4e09a06632f22ca76fe1f5190d33affe6825334` |
| `EVO-PCEREBRO-TOTAL/archivos/scripts/validar.mjs` | 253749 | `8c56061cddaaa2f93a148292f2db0c16ef01ed3f14fd02ac8a081668f8087ce4` |
| `EVO-PCEREBRO-TOTAL/archivos/server/pcerebro.ts` | 8121 | `e0feb906413cf773c24a305c83f62a562f51dc63b0c1e145f885f2a30ebee56b` |
| `EVO-PCEREBRO-TOTAL/archivos/server/pcerebroCerebro.ts` | 13532 | `0197a28090e285799e439a5e9d392e6d2a456b2e2b65e9e730569dc034051020` |
| `EVO-PCEREBRO-TOTAL/archivos/server/pcerebroControl.ts` | 5707 | `38b47d8ec405c1df4d37da9c70773ef51c2a832b2e20833ae8760d389806e395` |
| `EVO-PCEREBRO-TOTAL/archivos/tests/pcerebroCerebro.test.ts` | 15186 | `e7929961da899c3a12f754b6abb605a751f9a2bd92e21f9007029f2a1864f77b` |
| `EVO-PCEREBRO-TOTAL/archivos/tests/pcerebroEjecutor.test.ts` | 2267 | `13d4ff5810975eae4930fa9dfdccd1878b4d9285f09d81959a18024891d90c66` |
| `EVO-PCEREBRO-TOTAL/comprobar-total.mjs` | 2582 | `99b35c51ea8fc92fa4af6da4ccd03b22e1eccb2045d9fbe7a017d911b5dec94c` |
| `EVO-PCEREBRO-TOTAL/manifest.json` | 1291 | `8edca30270abe5fa08f1988100259353069c8bc9c397f089fd1e986acd2b82d0` |
| `EVO-TOTAL-C2/APLICAR-C2.cmd` | 97 | `2b2f312613ec580a7adac33701b98fb27551ddfdd982e42df2a8b47b830efadd` |
| `EVO-TOTAL-C2/CAMBIOS.diff` | 6142 | `aa18f4b321e2397eb70e67646659f1fa80aa70ce3b912607ac7b83dd62065d0b` |
| `EVO-TOTAL-C2/LEEME.md` | 5228 | `d04a77365543e93d81644abaac80ac85a42868aeeb8cfe243fc0d970ae98db17` |
| `EVO-TOTAL-C2/PRECOMPROBAR-C2.cmd` | 109 | `9d06287effed72e2853f1b66c0be0daca905c4b6ef116e560bd0da0b860aa9c5` |
| `EVO-TOTAL-C2/QA-APLICADOR.txt` | 405 | `8f82430f625456162aa20e565299d16b26a2cb245f6e0555caeed0a335fc0815` |
| `EVO-TOTAL-C2/QA-BUNDLE.txt` | 62 | `67ffe2cc60d63daf43690637ea895b09ea95691760da77a99deb89437b2a2e78` |
| `EVO-TOTAL-C2/QA-COMPROBADOR.txt` | 470 | `8b1cd2653393459313500c4cf5d8801d081bfd208cefd03147ca2baa70c8f19e` |
| `EVO-TOTAL-C2/QA-MODULO.txt` | 8610 | `9c3d1284f31c61cc05c269dcdd9e80f66b631a6824a575b0762107b40dd7fbb1` |
| `EVO-TOTAL-C2/QA-TIPOS.txt` | 10 | `c3d4ac2b9a2e9efafe598fd385cd05df3d30625a5685bd1c6e3995655c30b7e4` |
| `EVO-TOTAL-C2/REVERTIR-C2.cmd` | 108 | `dc649a4e79f5d4e7132aa18eea760cb92c04de15ffb7c92b16094e3019d28ea4` |
| `EVO-TOTAL-C2/VERIFICACION.json` | 677 | `9ef3f29a5ebe33cf6bc1dfe6a80a66c4923662a74ab233ac38e9f7c60b8ffb85` |
| `EVO-TOTAL-C2/aplicar-c2.mjs` | 7170 | `728395cdc322a793eadf264d7d197f97432ae2d2ddb58511e49ed99a032fc47e` |
| `EVO-TOTAL-C2/archivos/comprobar-total.mjs` | 2582 | `e325e7b22cb65cdd3085fd7828fc1746798637952c308c4b57cb3ba8ac6fa3c6` |
| `EVO-TOTAL-C2/archivos/server/pcerebroCerebro.ts` | 13872 | `cabee594eaee92f986dd2213ee107d5b7c3058dbf3ca9fa4a55e7b43956fa812` |
| `EVO-TOTAL-C2/archivos/tests/pcerebroCerebro.test.ts` | 18095 | `dbbf95b999a0e710c3487e8dc2435a2819603257308d7c4c12d8de28e4166557` |
| `EVO-TOTAL-C2/manifest.json` | 1512 | `425271fa3651548ef5f3b46bfc927fbd10b210342c6401decaf0cb0a452308bf` |
| `EVO-TOTAL-C3/APLICAR-C3.cmd` | 97 | `da0523b93b2327536bf74d8e339c335a9bb3774cb2615372ef20c4f3d221bc8b` |
| `EVO-TOTAL-C3/CAMBIOS.diff` | 22054 | `2993f8a3568a97c035da29bf0763346da722a72a1a5a2c73d1ba8fe8d485c205` |
| `EVO-TOTAL-C3/LEEME.md` | 6437 | `983e82d61e994d4e916f3cf40846239ded62f52edd7d71f78d7ca48ca8284bfd` |
| `EVO-TOTAL-C3/PRECOMPROBAR-C3.cmd` | 109 | `33a4f6915fc33a012f2e0637d79491b54bae0982b732b53b1d3ef2d72b001870` |
| `EVO-TOTAL-C3/QA-APLICADOR.txt` | 355 | `04a55519b9349650c4c6d82d0534b434c3f1a357b4075195a326d0a4674c10ae` |
| `EVO-TOTAL-C3/QA-BUNDLE-MODULO.txt` | 100 | `1ace0c18e34192705d50814e7ac4ae3f5310cbace3b36782cc4beb27e8679b9b` |
| `EVO-TOTAL-C3/QA-COMPROBADOR.txt` | 223 | `678321ee4721b19e6eb8a22db14d9cfefe375794b4117f396b6cda5cd7c0e2b5` |
| `EVO-TOTAL-C3/QA-MODULO.txt` | 11863 | `dc05715dc75e0da046e60a06520ada6ffae5d2cc9174b492824e328c0dcf5a9e` |
| `EVO-TOTAL-C3/QA-SINTAXIS-EJECUTOR.txt` | 61 | `710edf187fcd20c43c409b8ed492b27c63c9b35f7027af4d41c9a4630426ba16` |
| `EVO-TOTAL-C3/QA-SINTAXIS-MODULO.txt` | 56 | `e514fbaf3742334e3c3e29745905f91a047d24ed8fb2f6568565f4360b17586f` |
| `EVO-TOTAL-C3/QA-TIPOS-MODULO.txt` | 10 | `c3d4ac2b9a2e9efafe598fd385cd05df3d30625a5685bd1c6e3995655c30b7e4` |
| `EVO-TOTAL-C3/REVERTIR-C3.cmd` | 108 | `1c01b1fc9fb9108bbb414f790ca93f1afcc0c0a08c4dfe250825b7a9fc906aeb` |
| `EVO-TOTAL-C3/VERIFICACION.json` | 906 | `972ad9ba908eb9cf7e262fbd0af66c837cceee7024ae902c378585b44cd4689f` |
| `EVO-TOTAL-C3/aplicar-c3.mjs` | 7222 | `8be4c0e848a8b59411755b826f671d63bcc1b3d22a2503bb1c2790aa94d5a2b5` |
| `EVO-TOTAL-C3/archivos/comprobar-total.mjs` | 2582 | `99b35c51ea8fc92fa4af6da4ccd03b22e1eccb2045d9fbe7a017d911b5dec94c` |
| `EVO-TOTAL-C3/archivos/server/pcerebro.ts` | 9370 | `4d5adf1dc668a7033a2f63b26e00f68536551914f577276cb3d737d1b04f5496` |
| `EVO-TOTAL-C3/archivos/server/pcerebroCerebro.ts` | 20501 | `8a9720141da7a791b4079496033f939baa817c4d9c823128e67749cc66ccbeee` |
| `EVO-TOTAL-C3/archivos/tests/pcerebroCerebro.test.ts` | 24926 | `32de2a597eb2e6140fd6fe16fcbf4aa2f758f68472d98b41b99258f0e202d24b` |
| `EVO-TOTAL-C3/archivos/tests/pcerebroEjecutor.test.ts` | 4372 | `656ea20f2a76141f8c9a5532138cc15076e88d82eef24f10d8c74b973a428a05` |
| `EVO-TOTAL-C3/manifest.json` | 1785 | `522e6ca32cff5aeeb0ad05fe3fea322719482af0e842efa0af0e31ef6484028d` |
| `EXPORT-CONTEXTO.md` | 509699 | `4fc26b8122a356ab91a0beb31d7c7eb5450ce744dcc11ebac290bf7ee3b28626` |
| `HILOS2-R1/APLICAR-HILOS2.cjs` | 2155 | `b1b168edc4904a9ae0ed0a897d8526e1bc74fba901b99322a770d8a1c4f7df82` |
| `HILOS2-R1/APLICAR-Y-COMPILAR.bat` | 733 | `de785998409d0c91907fe7595f9f1fe7cb4c5673c302c3cb7d6b8b39de694bdb` |
| `HILOS2-R1/COMPROBACIONES.txt` | 307 | `57ab9aff71c2b075ebba8428f88bd9d9d0fe4c0ce49afdd856ec27bd2b9215f9` |
| `HILOS2-R1/LEEME-HILOS2.md` | 4965 | `0ac3b25adc4e974bdf5136a457c901cb1d591d8ed0b6e7cace27e12bb9fb45cb` |
| `HILOS2-R1/PROBAR-RENDIMIENTO.bat` | 302 | `eea08086038d071e0bd93fbff870a972b68af94f1e44d99da8d776c67f40a80d` |
| `HILOS2-R1/PROBAR-RENDIMIENTO.cjs` | 7070 | `840897d60678fd106a5130684e57595131bb40fd4da23270b93beeaec3471ce9` |
| `HILOS2-R1/archivos/server/inferenciaLocal.ts` | 6980 | `55344db8014d9ee02ab8c504887dce477e54afb22cf4d4402ac5d4251ec2b83a` |
| `HILOS2-R1/archivos/src/engine/modelTiers.ts` | 60550 | `6f5836f2514f23b4217f0725d7476eb0ce7e7363c3e003d3afaecf6e07cce449` |
| `HILOS2-R1/manifest.json` | 486 | `7834c6a88b0bcc425b03d503d2ad78f76d1f46a688cc732e2eec5cffd2efa405` |
| `HUELLAS-BASE-RECIBIDA.json` | 1678 | `4f4bb12d6df27ee05a3a5d8198bf9b6735e6a41c33a5f5a359738d984404e1e4` |
| `INVENTARIO-COMPLETO-CN1050.json` | 300234 | `068f2279a845cb95736e1f0dfcadcdc6b58b8205dda1e15c5d44284ff8740952` |
| `LECTURA-DEL-LOG.md` | 3270 | `8075060147ff33c415279c66c673de52456c405650b7a15296ca3f19a66079c3` |
| `LEEME-BASE-REAL.txt` | 5219 | `43ad7eb4191a02ea0c764958371151be68ea68c9b04eb267b054a8ce403a5222` |
| `LEEME-COMPLETO-CN1050.md` | 1942 | `d7ad611f7d7b189ca56832177725a584fee96d89bf0e22f2d252ec098a567862` |
| `LEEME-COMPLETO-UI.md` | 998 | `00e3dbd478a87627c839110360f182888cfe50767b565328c091e63dc1411c83` |
| `LEEME-CORRECCION-PRUEBA.txt` | 1651 | `64696e97f632e23a7137aac25ab0cb544a6c932972be35b9750da4584133fc47` |
| `LEEME-PARCHE-1.0.49.txt` | 709 | `4ffd499788a7222355dc6ac3d1557021ad9598e8af40a2a4022cb0557b4e697e` |
| `LEEME-PARCHE-v1.0.23.md` | 3274 | `59392520eb7bf3065c988e89d739b84e2cf18a80ec78267ff9b069fb0b77dbac` |
| `MANIFIESTO-CHECKSUMS-v1.0.14.txt` | 1715 | `894f22d1a58da7665af8587fe2617ec95dcb6f1f7485f1cc29de2583435fa9e2` |
| `MANIFIESTO-PLAN.json` | 448999 | `3c8468c88c09fa7d8e09f049f0787cb3fb9bb5b1f54a4eb4e00b38b2cff04a9b` |
| `MANIFIESTO-SHA256.json` | 3738 | `05d08d582b1746b5e28dfb4a84a201f37cdfe53c491aeb96cfb163f17013d2bc` |
| `MANIFIESTO-UNICO.md` | 1638 | `2c01b10a00af9dc570eeda21b5908d4e2f5486138926cbd2304316d5841dfe8d` |
| `MANIFIESTO.json` | 614 | `3ce875d4270de528a850fa025b1e5c50d331b5ce916bea37272b2c947f63a345` |
| `Microsoft` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `PARCHE-CHAT-PC-R1/APLICAR-CHAT-PC.cjs` | 2602 | `8945f2d2c99b6e335464f36a13c75c9093d3d241a64ce8e00c30cb47cff2df8b` |
| `PARCHE-CHAT-PC-R1/COMPROBACIONES.txt` | 817 | `bab5fea1ed799cf2b33e5e373974897ffbe2dcba2838ff7f7e6e7fc8e92cf5c0` |
| `PARCHE-CHAT-PC-R1/LEEME.md` | 4367 | `66a8d581cea81717f57b232dbe6615f3b0a7abd21e3776a78604aefbd82f2161` |
| `PARCHE-CHAT-PC-R1/archivos/App.tsx` | 354837 | `d119303dd8fb3b635abcdc0e624a1890c579b937916c041af471483d399896ca` |
| `PARCHE-CHAT-PC-R1/archivos/ChatCenter.tsx` | 176863 | `2a467eda5f5173f0d3c9e8140d1895be54926d0571897c3f8876f326786b89c0` |
| `PARCHE-CHAT-PC-R1/archivos/server/pcerebroControl.ts` | 3797 | `19fc96ba5e10df08e1eb46a49a8ebb92cf85fb16ecf2bbc59251136f90846b94` |
| `PARCHE-CHAT-PC-R1/archivos/server/perfilLocal.ts` | 12262 | `73d74ad6eae0a916c3c9584b526baa58693414535e7bc6f826c17f7e92882e65` |
| `PARCHE-CHAT-PC-R1/archivos/server.ts` | 661330 | `bec375d216ac45f68e6abf87eb8f6f3b0c15f0a0384a88dba79d9f0a55324299` |
| `PARCHE-CHAT-PC-R1/manifest.json` | 1078 | `f3defaafb0b34a3a14f69d8bc5545e8768a3ddfb1d93bf97b6ccfb65e8cce7fd` |
| `PARCHE-CHAT-PC-R2/APLICAR-CHAT-PC-R2.cjs` | 2867 | `2b9043724d7954a95218c5091494fd10e132d7d9ee2fcb8d6aa6ba7146178701` |
| `PARCHE-CHAT-PC-R2/COMPROBACIONES.txt` | 1422 | `1b1f29ae97bc7feb273174101a9edc93b24734bfd4c6b3c11cf4e70505418e8b` |
| `PARCHE-CHAT-PC-R2/LEEME.md` | 5614 | `1080f4fc226de39ed37cc99434276b8832e29731316852d093766f924f70c7b9` |
| `PARCHE-CHAT-PC-R2/PCEREBRO-HIBRIDO-APRENDIZAJE.md` | 5772 | `322bc6fc5ec069731475322ca498ce6ea61e8b75e27ac6bd7d46c65e1226ab45` |
| `PARCHE-CHAT-PC-R2/archivos/App.tsx` | 354832 | `563f59460bae176f6cfe38ee7d6fb2376a6eb68eaf22d30cba6c1ea3d137facf` |
| `PARCHE-CHAT-PC-R2/archivos/ChatCenter.tsx` | 176864 | `447af88e703eb12079d382ba32d147d0f967d970f52f6ba16bd383a69447acc6` |
| `PARCHE-CHAT-PC-R2/archivos/server/hojaRutaPersistente.ts` | 8420 | `85d50d28aab340b1c3611a26d083bbaaf5d00bfb835eb549360009cd7f28c7fc` |
| `PARCHE-CHAT-PC-R2/archivos/server/pcerebroControl.ts` | 3797 | `19fc96ba5e10df08e1eb46a49a8ebb92cf85fb16ecf2bbc59251136f90846b94` |
| `PARCHE-CHAT-PC-R2/archivos/server/perfilLocal.ts` | 12202 | `83240b791a755a559892ba0279e15c3504ba73ce849561cbeceeb9f8537ffc18` |
| `PARCHE-CHAT-PC-R2/archivos/server.ts` | 663835 | `16be1755bb76b328f02f159e581f392aad97e40af384267ebf4598349f5b1e57` |
| `PARCHE-CHAT-PC-R2/manifest.json` | 1767 | `75bb055d6bfb54a982ed548fd4e2c30532a66bd98218128ca5510ce23c31c5cc` |
| `PARCHE-FOCO-PROXY.json` | 1262 | `6a5f61713a54b153bf4e2e32ea55003e48efc3a8e96c3e48c3e7db0d49f51c87` |
| `PC-CAPACIDADES-R1/APLICAR-CAPACIDADES-PC.cjs` | 2428 | `d434e9976aa0a687fd26866f0136c078702b443ed4414ea741da298f5e34064c` |
| `PC-CAPACIDADES-R1/COMPROBACIONES.txt` | 1623 | `72d6a57576b80c6d58623c4ad4d1fe8fabe7ec877d2333ac5ea794aaa973bc6e` |
| `PC-CAPACIDADES-R1/LEEME.md` | 3551 | `2565e1646e02da2d460e3590df86e81880a1036dfaa29537276bf32f381e11df` |
| `PC-CAPACIDADES-R1/archivos/server/pcerebro.ts` | 7060 | `20a01d75b83a108206776ae9b3adecc49c32cbe578c823338995e1e836f968f6` |
| `PC-CAPACIDADES-R1/archivos/server/pcerebroWeb.ts` | 7405 | `d586082652f43fbab36fe7915373fed59fd558b276d0b53f1862b1daa861c0ab` |
| `PC-CAPACIDADES-R1/archivos/server/quickParser.ts` | 15817 | `205d80bbc5771172863b8106ea25c0416742680e3b5e7698701a8cce0b07f9d2` |
| `PC-CAPACIDADES-R1/manifest.json` | 600 | `e355e08f6b937eb9fc8727462bf99db7b17d6c789f986552b7bd303971736ee9` |
| `PROBAR-PARSER-R3c.cjs` | 2817 | `585f68500f6622a4def323e94e0f4b41b0a9ec1bb2e5e6cc6cc83168ff441ce1` |
| `PROBAR-PENSAMIENTO.mjs` | 1834 | `a0caf125a9ad1d26793ce93f90709e9bb823a43d342724639e5a3924504c8a84` |
| `PROBAR-R3.mts` | 6419 | `b00a0aa5251c26797fd742eeea0d0af2a5ba1756912307681992f05ea0c647e6` |
| `PRUEBAS-APLICADOR.txt` | 405 | `07750ce5216de7d9ae4387413c9bcd1a16dbbd9f09254dac3d0967aec373af21` |
| `PRUEBAS-COMPATIBILIDAD-R3a.txt` | 1632 | `a934c5aeb94c3cb44ffa5f8efdf3998c6959513a73db9058ab695981bb0e5646` |
| `PRUEBAS-INSTALACION.txt` | 7943 | `da921c75c5c4a47ead23ab233233c3d242e9ee355b894f7ab490d36beb4030f4` |
| `PRUEBAS-LOCALES.txt` | 1326 | `51373f91ba83a5235511a32fdd6b2e966f56fccd46a8300918d2fde4add9d1d9` |
| `R31/APLICAR-R31.cmd` | 2693 | `0cc3937295ee2308f0b601ebe8799576661d1313e4b5e195786d3176331ceaf6` |
| `R31/LEEME-R31.md` | 5442 | `babf30a0854ce6e59b10c86738dc9f796bf5f080e4f7c8a09597d461f45f0d1c` |
| `R31/REVERTIR-R31.cmd` | 1272 | `17aab55a4c986c76c875a5a09331cd4d3706053a683502160b50f276f4d5499a` |
| `R31/REVISION-FINAL.md` | 4804 | `993a6c2993cf3072a081451461cb84842da38c843377425f39222cbde2d72b28` |
| `R31/VERIFICACION-AUDITORIA.txt` | 5316 | `bbba9f805b40f2d37d70c05d4f91367799c85a7c02bda73515e025f89492b855` |
| `R31/VERIFICACION-R31.txt` | 2449 | `f4880136d221a648e60782b269b6933321dec78723046f4f0ad64bdd00ef1702` |
| `R31/VERIFICACION-REVISION.txt` | 5015 | `0a8e9f1a77d1a497ff18ae3f650cc3617f0387c521f1122137fa7da140ec37c5` |
| `R31/aplicar-r31.mjs` | 18355 | `b5d48d276d1c0bb8d1be51123dd99f8aebbfdc92d73f3283b7a620e3dfcada77` |
| `R31/archivos/server/herramientasSesion.ts` | 3713 | `96dac70a7eae7d2a340379d1e3ebbf86ecf0aca96e5eb3ca091ec4becb28c1b9` |
| `R31/probar-r31.ts` | 8387 | `cb94d6aff2ea5054ae5d8dabbd19417e5e0234ed5c688ba19841e571cb91a9da` |
| `RESULTADOS-APLICADOR.txt` | 1196 | `500e63c4806a5e43d7b77a2035595f7e8f81e37db84ffdfc60ce76941abdbb07` |
| `RESULTADOS-LOCALES.txt` | 3184 | `900fcbbb2575b2d0f0632f30765564a5292bc722dc9e6d4421b54e5183296ed5` |
| `RESULTADOS-PLAN.txt` | 932 | `26c5fc3ba5511194e516450c7b28dca581e0872fe1706e5b95facfab03b58837` |
| `RESULTADOS.md` | 2036 | `8f369b4a4631db950d332f037230fe630ac47c8a0a5c08cdf31d6883edd2174c` |
| `REVERTIR-PCEREBRO.cmd` | 768 | `0201e76ec1b9f44fcd260beebaa5869bb9f7f31a6be2da77c393405cef35fb36` |
| `REVERTIR.cmd` | 122 | `cf05c61776fc41718aeeacfb51bd9cfc7596b24b60c467915d050fc9e35cff5b` |
| `REVISION.md` | 3955 | `302f87bde8699332046b3574066ec846f5046d10d706ec90b6f7788e46db2c13` |
| `RUTAS-DEL-SISTEMA - 2.md` | 4866 | `14c699869774d8689ac4f5741e3bc7c3df9bb4cbbbb5821566ba5168dc94afd1` |
| `SHA256-PAQUETE.json` | 3035 | `673db9e272a2fd538f4fe83afb0a1b0821120399ed4fe6dd731fa6efea4186ee` |
| `SHA256.json` | 1538 | `4e814f59dcd67dfad53abfff39c8c40b7e8910678ec9df403ec9199ce7c4f37a` |
| `THINKING.diff` | 2789 | `2b06259457c1a4537c3054d1ecc23a47571ad8bc2b5ecab36af9701072d5f984` |
| `VALIDAR-CORRECCION-R3b.cjs` | 3063 | `1c9001336fe6046b809b89aabd8f4f7c3c0c7cf9f7bd22c4916f7e1734c3e216` |
| `VALIDAR-GENERAL-R3.cjs` | 2821 | `f3aa834f037b6420f794031a7ac08337292838a36229220ed5d66f8022ffe6eb` |
| `VERIFICACION/build.txt` | 1420 | `6c14b1c4dfcca76ed5504e49e4490b823b9208e1ea71886298338bc4bd828f95` |
| `VERIFICACION/editor-regresion.txt` | 511 | `82cd41daf56f38850b8e762a62c7f5a61d6cc1b443927bbf328c8246e10a22c6` |
| `VERIFICACION/mesa-interfaz.txt` | 357 | `59ec208799122eabfe3bd4949e5aeabe8004f0975790c234c760acd9b9e96b8a` |
| `VERIFICACION/ordenDeObra-corregida.txt` | 6207 | `dfcaf283954a82477296afdc38647c9063d8482f48e27de25fda643288379590` |
| `VERIFICACION/ordenDeObra-rojo-reproducido.txt` | 6234 | `80986f65894b72ffe8478e93db1c5028352f2d5b701c6c5274899e913acf412b` |
| `VERIFICACION/plan-69.txt` | 3013 | `0cc15c189b272f8e39f96951ee643c4e5ee634f67a32cc82f0a051bb93206663` |
| `VERIFICACION/validar-completa.txt` | 212056 | `60e43f4681fb3914de36188235c32678de913c20f4d5b0900932f9797a724db3` |
| `VERIFICACION-PCEREBRO.txt` | 1564 | `7117e9eaf2edd873cf165f7323f892a752c3db2ae4bb7f93bb206a1e49e204ac` |
| `VERIFICACION-RESULTADOS.json` | 70339 | `9d70c68167c5e99fcfc0c33c90e576fbc715f1b40f34590f5ba21dc757196868` |
| `VERIFICACION.md` | 1329 | `f5181317ce97ec782db8c38c9f05a1642211598092e9602e1a05f9d0a40db9da` |
| `VERIFICAR-FOCO-PROXY.cjs` | 930 | `b1d5b574a7608fe31c56a237dc4b0fa2cca4fb0d372e32a9310bb5aabd822ffb` |
| `VERIFICAR-PLAN.cjs` | 923 | `78b712633e6c74e9d39761fe7ccf15eab268b77c4f9e0a444617091c2eaf01de` |
| `__pycache__/agent_bridge_5000.cpython-314.pyc` | 61828 | `55783bd4e29f5a97ac741500bbbad83fc3a9ade121ccd4ffb3e4dc2ee52c7808` |
| `_limpiar2.cjs` | 135 | `dfa5230b6d8d993fc02df3bbb26e0bb51221c91b4fcddb38e3ad5d3866a3c067` |
| `aplicar-espera-manual.mjs` | 7241 | `4f91362c4faca4518024b294b2bbbc046b39f60b44171e0b61b453dbce1d98fa` |
| `aplicar-pcerebro.mjs` | 5642 | `e30589db6fbf6d808df9faee524857a1074f9a83c6695f2eee6d4655bfc527f2` |
| `aplicar-verde-capacidades.mjs` | 5657 | `dbf0b8f8c9570b457d82e19dca92c3319bbc10f614e3d8e919523b7fc543a75e` |
| `archivos/scripts/validar.mjs` | 253424 | `6bac19a98ebb4db1805b910c94b9ac8301ffd92c2e84a494d2b64dc7e42d6ac5` |
| `archivos/server/hojaRutaPersistente.ts` | 8420 | `85d50d28aab340b1c3611a26d083bbaaf5d00bfb835eb549360009cd7f28c7fc` |
| `archivos/server/pcerebro.ts` | 7060 | `20a01d75b83a108206776ae9b3adecc49c32cbe578c823338995e1e836f968f6` |
| `archivos/server/pcerebroControl.ts` | 5487 | `5ad682785b2ea6eedea4fa9500f6178de593c1fd2873505bd66432839c0e2146` |
| `archivos/server/pcerebroWeb.ts` | 7405 | `d586082652f43fbab36fe7915373fed59fd558b276d0b53f1862b1daa861c0ab` |
| `archivos/server/perfilLocal.ts` | 12202 | `83240b791a755a559892ba0279e15c3504ba73ce849561cbeceeb9f8537ffc18` |
| `archivos/server/quickParser.ts` | 15817 | `205d80bbc5771172863b8106ea25c0416742680e3b5e7698701a8cce0b07f9d2` |
| `archivos/server/trabajoFondo.ts` | 9419 | `8b7d2afd9f1dc06e72f99e9e2cb76ee7e42f1e9460ec3aa8c39521effa30ba15` |
| `archivos/server/transporteFondo.ts` | 2036 | `9eb9ae20d16b8773bdec05487b4425c0a5032bf6e012341b67b0a1c1547772ad` |
| `archivos/server.ts` | 662757 | `3cac03d2e17a3880ce7e067fc441d07ef0628df98d5002971fc1a225f6799825` |
| `archivos/src/App.tsx` | 357377 | `e1ca1b51a40c1311e6e5373722a85d006cf17c2538336bca4d09c971291151b4` |
| `archivos/src/components/ChatCenter.tsx` | 176979 | `fa652e33288dcef8b21086f81adc34b72356dc6bc095da90c9a936b7c69e7011` |
| `archivos/src/engine/colaFondo.ts` | 1894 | `8f24b0aed28d9ede5d53f8f2a34294ecd245ed17a92f35366e16853b69bd592e` |
| `archivos/src/engine/pensamientoOllama.d.ts` | 110 | `9ddf1e5b81ecd36f01c784921b744d87b745560c5ef3423cf799d3549c953e1c` |
| `archivos/src/engine/pensamientoOllama.js` | 3112 | `c41a40e567e8ba8fe4a768ab0470f6f0022c144fe7b40b3e5376b305dee1cce6` |
| `archivos/src/types.ts` | 8535 | `c550f8fc7e47d57a171c83c86af99911cce546e655892c562700937ef4c9b6b8` |
| `archivos/src/utils/engine.ts` | 53678 | `ed4be1ad46051352e61ead85c155e1d5dee0159976a02c9db3a85cc1d16d3ddf` |
| `archivos/tests/colaFondo.test.ts` | 5511 | `5b0123a43ffdcfb77eb59cda01bf414f80013ce16bd47a8395c45946da0f3589` |
| `archivos/tests/trabajoFondo.test.ts` | 7357 | `70b2000e05d445c58c3c48bdc51b727206904d755a21aefece71c0120360d68a` |
| `colaFondo-LOCAL.txt` | 3158 | `e82a49bec2975f7b9e6533423ddfcb9b47d93ef924c960372d82cf5ac4c80465` |
| `evidencias/CAUSAS-Y-PENDIENTES.md` | 3080 | `58f07b80225edfba3cc07ab252103633b96cd7323031dcf5414d88caa451e650` |
| `evidencias/aplicar-guardas.txt` | 405 | `d3589976c2b24f4479c96ca969e219995a71536994cd0659cf48557195cf7de9` |
| `evidencias/aplicar-original.txt` | 448 | `088faa5a796a9e7be53e7f76929a499f7479bae92bd26f51ee15210ecff85b23` |
| `evidencias/aplicar-pcerebro-anterior.txt` | 448 | `088faa5a796a9e7be53e7f76929a499f7479bae92bd26f51ee15210ecff85b23` |
| `evidencias/aplicar-sdk-ausente.txt` | 62 | `74ef4cb39698f1c4d910d127e97c3aa86145f36d8966e8d8bd3536f88d9941ba` |
| `evidencias/atascoSandbox.txt` | 2111 | `b6a4e243b3d3f105816f15266e5faf4ae1a246b4383ae31f652a03652ae370a9` |
| `evidencias/atribucion-corregido.txt` | 894 | `56a862cd04f05fa17f5f1aaebf315e161d6d35f42bd333dd08f88e1b1b4a204a` |
| `evidencias/bucleAutonomo.txt` | 9265 | `0e90886b9ef4d7bf812957082d0318fdcb822a88f26c1446ba6891f47e6913c3` |
| `evidencias/build-definitivo.txt` | 1754 | `9366422cf285f19df52de7c17595e39d78024e8d5b25f26c64b5051ee5988b25` |
| `evidencias/build-ultimo.txt` | 1752 | `858c7a6db0ecbc579c7cc122951ddc92af815e6980d0e0ff5c7ecdd042a4af11` |
| `evidencias/creadorWeb.txt` | 9822 | `f4de0b3dcfbedf07deebb63d133901632016866c813c1f14962a25d52dc94bfb` |
| `evidencias/herramientasPequenasVacio1050.txt` | 3658 | `d3f051b96f2f76d0c7bb23212efcc5335e8df16f62807395177706de6d160d95` |
| `evidencias/peluza-entorno-corregido.txt` | 1913 | `76a109d27d46d62ec1273fbdde571b93a4025369cf2a413684d13fba1fbeaad9` |
| `evidencias/peluza-repro.txt` | 2055 | `e6521f293cb631b7c999b92568afb97f8944574891bac1771d118d6ee2299c0d` |
| `evidencias/raizUnicaPCerebro1050.txt` | 943 | `b0dafee4fc2e0e0e2f1edcd290c2a3fb8425d86172bce0d4523e3d99604de54f` |
| `evidencias/reproduccion-codificacion.txt` | 169 | `949cf4bd0f6db4e500275d8e7968e175a596a298d1206e1921f811c9ceeb9b68` |
| `evidencias/veredicto-final.txt` | 214358 | `7e5fd2a414dd169e90bed00da3e62be3951a618a46e2d99c810ff86dd569e4ae` |
| `historial.md` | 925 | `bc92de0102047ea415ac2702cd78bc4537afff0c42810bbeb0c51724606f0d64` |
| `memoria_history/memoria_20261203_013948.md` | 75274 | `01d7fd02f083842e29ca6851bd4d9dc35dda43f2139b79b81f6845ddf9d43f63` |
| `memoria_history/memoria_20261203_015257.md` | 75536 | `1aee4af8396e83e2462cab495e93e9617ad8c69ec63ca758e1ab61c5c5f55405` |
| `memoria_history/memoria_20261203_020911.md` | 75798 | `b46d93b5731a1b18bb347fefe92aff4f7828ebe0df7345360497879f97b21f4b` |
| `memoria_history/memoria_20261203_024647.md` | 76060 | `6686c1f00042d2173109e68e903fd1fec7e17b2de0c1c8514b73c82952b381b1` |
| `memoria_history/memoria_20261203_031713.md` | 76323 | `e35df1249c4bde3a71c2e9b9df87c5a4d012872fd222abbe2465acedc9424b55` |
| `memoria_history/memoria_20261203_031801.md` | 76578 | `5a306bc31dd25ae972eff8d1b33bedeacb56ecadf3a0299893783e3fe34086c2` |
| `memoria_history/memoria_20261203_031930.md` | 76833 | `525a641d64287a1c2ac7d0a62ae6b70c935ee44ba7048aaf34df5d9ec89d1bad` |
| `memoria_history/memoria_20261203_032113.md` | 77088 | `4c7fc52944b9a2f59f22fbd778bd7f05fb717eeeb2d3ded95bdff5a08a2e18d8` |
| `memoria_history/memoria_20261203_032209.md` | 77343 | `23ca20d8a6295e98a603bda52274b4cb3e8d37999de95013b65608eb94ca09ce` |
| `memoria_history/memoria_20261203_080704.md` | 77598 | `a839f455c55e4845435baef4d60da928d2df965bcdfb0636fbfc946c40305c91` |
| `memoria_history/memoria_20261203_081017.md` | 77777 | `bb090e3f208e821dc9ef2c7acb866b9fd16d8d0b2c4cd954310bcfd63b264a9b` |
| `memoria_history/memoria_20261203_081450.md` | 77936 | `23733c0f94df384957f77923a2344dfcfa111996ebc7ffa715b2337a30b09e46` |
| `memoria_history/memoria_20261203_081517.md` | 78063 | `5d7df8892dab80e19f42f59e58d6ab4ac0fb6656183752b52bd2f61deb70777e` |
| `memoria_history/memoria_20261203_081555.md` | 78176 | `97ee995fa01d700bdb0bedf664f05a78c4cd1c74da6ae85a08fb28f27319869e` |
| `memoria_history/memoria_20261203_081819.md` | 78335 | `26e0e807f93cfa0e817278e5df2e91e89a39712667e4c1f327c85b7c2a7cc7eb` |
| `memoria_history/memoria_20261203_082014.md` | 78596 | `d5a382611110d0a4862450f262736c7233862748171a6b27ff799f166a076f3e` |
| `memoria_history/memoria_20261203_152944.md` | 78755 | `b3af18b2cc3179bdba6dcaef6c7911f501cb20bd4526131b0f29b241936aefae` |
| `memoria_history/memoria_20261203_182821.md` | 78923 | `61bc5c94931e8a18a91dbabb461c6ea4542bab2e4842189683457d85570439d7` |
| `memoria_history/memoria_20261203_183817.md` | 79183 | `7205a2bd9bd07708ea8be4e29f26925a26fb13b725b10eaf2137adaadbc5ae60` |
| `memoria_history/memoria_20261203_212019.md` | 79351 | `4a5dbf57101378021baf4b4f63494fa19c17e7746d2578a8b8b021a80e6a0a22` |
| `memoria_history/memoria_20261203_215133.md` | 79708 | `d46ed945cfcbdf5e5d135ed2cd3d0917e87d6e8ad4453ba05153603e1e536c3e` |
| `memoria_history/memoria_20261203_221128.md` | 79884 | `e2ff2e11f8d47b08cd531f0327d842761858af63a93b88a543f4964612a31367` |
| `memoria_history/memoria_20261203_221359.md` | 80057 | `41da8a16c718e66f1c06589297be812a2b994d694b265a83c2598514f6a8fbe3` |
| `memoria_history/memoria_20261203_231046.md` | 80233 | `ad430c1211de9ad48d448d547c0d0cdb31c7257b36ddbcf5ec671fdccc9810a1` |
| `memoria_history/memoria_20261204_010603.md` | 80412 | `eb105f49cd47dfcb98cf00ee3be31e6c4ee09aee8032b7cbba6fa87de6cca1f3` |
| `memoria_history/memoria_20261204_013737.md` | 80597 | `72586350e9cbf256594ff48769b9bd011039c85a1aec6a19672ff4bf98201640` |
| `memoria_history/memoria_20261204_013952.md` | 80776 | `21eb25a4308a3eea09f0e3f74725f129126ca289567c933c3f27e88db27fcbd6` |
| `memoria_history/memoria_20261204_014235.md` | 80954 | `7ec1577667b93c6256fa09ebb21115d90f45d8c481904895c4d0c9ecac73bbe3` |
| `memoria_history/memoria_20261204_014350.md` | 81132 | `f7fa6e796e5c2a3226c99311179033b1e1afcad41f884ed1e1a8176dc2a388c2` |
| `memoria_history/memoria_20261204_014631.md` | 81311 | `c87aa5fb065491732f8c7fe048d66070e99f58dbe65287485d205622e7148356` |
| `memoria_history/memoria_20261204_014718.md` | 81489 | `116e585cd12559a9ec458692400bb965336d78dd5ed65302b89b90967172dba8` |
| `memoria_history/memoria_20261204_043111.md` | 81667 | `435ae24f8a0002473f41b17d357a80ce7a488eb5355f4c28a0b842195e22dfc8` |
| `memoria_history/memoria_20261204_043614.md` | 81799 | `86736a23ffdacd7f976b3664aab9832bf1c055fece22e4b2f6d12d7e4d87b9b4` |
| `memoria_history/memoria_20261204_050459.md` | 81926 | `c8c78dc75d8e2e2e1c838d55e34b17c25526c3643e152163cc9059b9e8c0ace3` |
| `memoria_history/memoria_20261204_051032.md` | 82049 | `fcfeafc135eb296c278d580eb1f78e7589f74080ad66f2cbe9c4fb5699684838` |
| `memoria_history/memoria_20261204_051141.md` | 82193 | `db29e5a180e688dd17663c85fbf5d05331fe57bf93700e582adf4a699371b96e` |
| `memoria_history/memoria_20261204_051249.md` | 82337 | `051948c610920591dc49981dca0dd9b6fc846ae8c694290be15dd3485e7a8bcf` |
| `memoria_history/memoria_20261204_052911.md` | 82481 | `5e41a9129ca9728f1d54aa32ab78bc7b59d0efc19e7c371eb54963e10f37a23a` |
| `memoria_history/memoria_20261204_054043.md` | 82625 | `3c9485e87601307204deeb20c7d0a44e3eab69ccea61fe04b55b0c70647c8f5e` |
| `memoria_history/memoria_20261204_054224.md` | 82839 | `5823f72518a3689f94a373c04d5e819c05894eec050f7283950ba745a417e773` |
| `memoria_history/memoria_20261204_054409.md` | 83053 | `06bd3bc42b85c8a3b3c3b82d331f51604a944c2174d388ceab362fd45b846df7` |
| `memoria_history/memoria_20261204_054759.md` | 83267 | `c8f8c279a6e637a8f17d77946a6b2040552ef2d15ecc71e2d6ae47c249cd0c90` |
| `memoria_history/memoria_20261204_214529.md` | 83411 | `f255bfa1600bcd1edf53fe47fd59bc01a414aa7c13d8f767f8042bffadef58fc` |
| `memoria_history/memoria_20261204_214705.md` | 83593 | `ef43f2376a2fc7d065673279cb3140f55e0750033fd6701cadbeed1d779b5ec3` |
| `memoria_history/memoria_20261204_214839.md` | 83857 | `fa9fd07446b9e4a259b8852793cf88e4eca7ff6da877c2c33e85451316f451e8` |
| `memoria_history/memoria_20261205_011510.md` | 84121 | `a66ac9a90ec523469f4f4cbdff40033208f9a6b5b267bfb560695d98b0598aef` |
| `memoria_history/memoria_20261205_011924.md` | 84287 | `4d0ea01a702c734be4296a05e066c4499eb4dbf723e7d080dcefa2f5ac538d72` |
| `memoria_history/memoria_20261205_012231.md` | 84433 | `910ba71b026994753473111aa93f968dc5e68c459c297ff8b3d45a35be60c6a4` |
| `memoria_history/memoria_20261205_014305.md` | 84581 | `7862516991c3e9d5e533ff23a95b8829993e2ff4f368146f99797b9b091831de` |
| `memoria_history/memoria_20261205_014940.md` | 84720 | `e32e3d0977dd1b29ecfaa580dd2204bd9d8b32d8c99493c4d5050b047154d12a` |
| `memoria_history/memoria_20261205_015009.md` | 84854 | `69f87fac316b5b7250f2ee889d7badaef5c57fa5c2bc467ea77411cfc07b06cc` |
| `memoria_history/memoria_20261205_015041.md` | 85068 | `cf2c390dae98e0bf828ff347c24f6b45b007f6b5b48d6aee528b1d8d8e86e396` |
| `memoria_history/memoria_20261205_015117.md` | 85202 | `52943956a63a4abc248d850145569de6fa4b0734bfe9a9a6943c0315b1e6e13b` |
| `memoria_history/memoria_20261205_015147.md` | 85416 | `badf7a076f6d408d247dea3e0d369ad8f4dd1af6012faca5895b546590bae4b9` |
| `memoria_history/memoria_20261205_015437.md` | 85550 | `dfc3604ebb074ef323244f2fc73f87576baafbcf2e2f289de5d5cc84a2116ff5` |
| `memoria_history/memoria_20261205_015607.md` | 85764 | `0eacc4e541575b46777c449efe1c43e138d9612b282249e4ac78f749aee64fcd` |
| `memoria_history/memoria_20261205_020301.md` | 85978 | `6687851d4c500befb8a7a8e8383ec74ca26f94b972ecbddbae20b950d3112370` |
| `memoria_history/memoria_20261205_020449.md` | 86117 | `492dbc0a94df030b1ec255f9d5d8c8a330b8a6642cb90be69c72f8e7584fbaaf` |
| `memoria_history/memoria_20261205_020749.md` | 86256 | `de958586e4bfa0c7086d93afa3f0ce979c2c622fd99e2c3f954585dca98b2423` |
| `npm` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `package.json.cn-original` | 7843 | `9f3e164dccdf10d6f6835fee81cafb46b9e61cb80f12f715fb57239fdbb67009` |
| `parser-LOCAL.txt` | 537 | `59b6c8869764f7a06c35bab58779f9100f7275c141f3464c3584fc424c6a29a4` |
| `probe.mjs` | 1296 | `92eaf93eb2c39a85d3e39944d6fbfd11cf9a6e2d8da70111de2032d51cad6d92` |
| `regresiones-LOCAL.txt` | 1178 | `9cb241a0c8ffb54f858b988245908d395654dc6337b7a61fc16e29cb019176a5` |
| `scripts/__pycache__/creador_daemon.cpython-314.pyc` | 273683 | `51b823396efdda45ce1b09d12de67174a242a12879e0bc93767c87a8b6eb044f` |
| `temp/tmp0xrolcuv/http.jsonl` | 101 | `a46061b74ffebd18fa14a7d574f27833001a9ca6db109234cf1c5a32b4b10598` |
| `temp/tmp4__cu_hp/http.jsonl` | 101 | `81180253c27c0a4e3b508feea10383367dd700c868b713123b99c67ebe5532a2` |
| `temp/tmp5zg2gpmn/http.jsonl` | 100 | `cb08e0eb2ac0e592dfdb05320e80d643541428c28133c8ab12d06cb5201f5e20` |
| `temp/tmpah62_vjm/http.jsonl` | 101 | `2e989219f8b6282474c6030324b91fb5687ab336a2fabc48ba69a74d204376e6` |
| `temp/tmpb2wef1fm/http.jsonl` | 100 | `28265b07a4000d3d2ac4c4003aa29347aeb5fc693647491e7f6925787e576ccf` |
| `temp/tmpb92sawm2/http.jsonl` | 101 | `27abc0b3959902349491d41c5a697f6591dffba5e2ee46a00c8494bfc38ec0fd` |
| `temp/tmpfp5mb2cq/http.jsonl` | 100 | `f1686633e8dfc4ab4c5b7c0641f4c9db723c6d711f5402461cc1452b7a17dbeb` |
| `temp/tmphofyjip4/http.jsonl` | 101 | `7bfac18c25ca94541fa0f853fa9d09bff7b9dab8e1531b612fea1226cf10a90b` |
| `temp/tmpk9atf2bm/http.jsonl` | 101 | `e73fbda3bea6ce4bc0f1ecfc830e510d65c5f69b522339e00d38be1703fe201f` |
| `temp/tmpoc6kz516/http.jsonl` | 101 | `d7435a7036a7b001090a1bb4e1e6e88d43e959a5a5313d8f2aedcc20fcddac3a` |
| `temp/tmpr98crk7w/http.jsonl` | 100 | `8eb0a879342adb9b989b8273d3a5efb4a48a15de629cbadf9549443c5407b6f8` |
| `temp/tmpss_maojv/http.jsonl` | 100 | `03b5df9182eb133158645a2c88690bbe7f277230611e4d535d4378b560160ff6` |
| `temp/tmpxlh7ws9w/http.jsonl` | 100 | `86b7f92886846ce46f6435075a802f9971b32475e241a39b074e936636080be1` |
| `temp/tmpzdv3l_pn/http.jsonl` | 101 | `f1df02c08661a75ba36ec66bb48aee099e84718b26d44a27f77103de95a136d0` |
| `trabajoFondo-LOCAL.txt` | 3529 | `15623724273c7cdc91342ff4cded2d9527a2821d50f91739d8f0758d1b5306a9` |
| `vite.config.ts.cn-original` | 2839 | `c0745dee6bd148604f596ddc7376c511b51943edc7333146be18c963fc72702c` |
| `web-cerebronico-v1.97.3/app.js` | 4525 | `201c4c2873fe7b2d04627ba669b97f9c166a65e0cca3770ced7015ace1d1f00d` |
| `web-cerebronico-v1.97.3/index.html` | 18590 | `88e75d77227a64af227a42b18da0d7e8550ed5156bbda4738c75ee3a76967031` |
| `web-cerebronico-v1.97.3/script.js` | 7124 | `2b6d7515a63a91fcef42fcbf77e8bc9310efe85ec3a2c68b522442f3bcb49b07` |
| `web-cerebronico-v1.97.3/server.ts` | 805 | `9a612b11c1067e62d31147cd6ce7a32019a75cc1427bcc8546b41f459528def4` |
| `web-cerebronico-v1.97.3/styles.css` | 11400 | `13ac70e8cb0cdaf3b4a07167ef684073a7ed02412e7b6d57b56780f92e206f3e` |
| `src/engine/rutasSistema.ts.pre-val` | 14221 | `58acdb20daacb14e3a6b716c1cd08c2d013546ac71ca6c1271d54e3bbd0b3a6d` |
| `tests/rutasEspejosDerivadas.test.ts.pre-val` | 4476 | `ed5b27d9bdad168e15b3045210037fd75b7b711ba253554b5e70c5c7fe923343` |
| `tests/rutasSistema.test.ts.orig-tmp` | 31533 | `512c8a2057e87b6725bc3eb61d5ee41e07571cce630b1b0cb7ddb2cacccca959` |

---

## Registro histórico original (2026-11-07), no estado actual

El siguiente registro se conserva íntegro como documentación histórica. Sus destinos corresponden a aquel árbol, no a archivos incluidos en esta entrega.

# Manifiesto de limpieza — 2026-11-07 (v1.0.2)

Limpieza pedida por Mario: «implementa todo lo que veas en mi árbol … y haz limpieza».

**Nada fue borrado.** Todo lo retirado vive en la papelera de la casa, en su ruta nueva,
y se restaura copiándolo de vuelta (o desde el panel de limpieza de la IDE). Lo único
eliminado en serio son los `__pycache__/`: bytecode regenerable que Python vuelve a crear.

## Qué se movió (51)

| Antes (raíz del proyecto) | Ahora | Por qué |
|---|---|---|
| `_build.log` | `.cerebro-papelera/limpieza-2026-11-07/_build.log` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_build.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_build.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_check-catalogo.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_check-catalogo.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_chk-dist.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_chk-dist.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_diag-71b.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag-71b.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_diag-71b2.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag-71b2.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_diag-skills.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag-skills.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_diag_suites.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag_suites.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_esperar-dist.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_esperar-dist.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_ev2.py` | `.cerebro-papelera/limpieza-2026-11-07/_ev2.py` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_fix-2.3.22.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_fix-2.3.22.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_fix71b.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_fix71b.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_lanzar.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_lanzar.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_limpiar.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_limpiar.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_limpiar7.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_limpiar7.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_parche_bat_packs.py` | `.cerebro-papelera/limpieza-2026-11-07/_parche_bat_packs.py` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_parche_huerfanos.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_parche_huerfanos.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_parche_seguidor.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_parche_seguidor.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_respaldo-pre-2.3.9-2026-11-04T08-59-04` | `.cerebro-papelera/limpieza-2026-11-07/_respaldo-pre-2.3.9-2026-11-04T08-59-04` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_run-build.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_run-build.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_sonda_5102.py` | `.cerebro-papelera/limpieza-2026-11-07/_sonda_5102.py` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_suites-2.3.22.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_suites-2.3.22.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_suites2322.log` | `.cerebro-papelera/limpieza-2026-11-07/_suites2322.log` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_suites2322.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_suites2322.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tmp_fix.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_fix.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tmp_lanzar.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_lanzar.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tmp_lote.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_lote.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tmp_sesion.cmd` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_sesion.cmd` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tmp_suites.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_suites.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tmp_suites.log` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_suites.log` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_tsc.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_tsc.mjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_ver.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_ver.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `_ver2.cjs` | `.cerebro-papelera/limpieza-2026-11-07/_ver2.cjs` | residuo de una sesion de trabajo (sonda, parche o log). Va a la papelera de la casa por si hay que reabrir el hilo; no es codigo fuente ni valla. |
| `tests/_diag_horma3.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma3.mjs` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_diag_horma4.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma4.mjs` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_diag_horma5.mjs` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma5.mjs` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_diag_horma6.ts` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma6.ts` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_diag_horma7.ts` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma7.ts` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_diag_horma8.ts` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma8.ts` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_diag_horma9.ts` | `.cerebro-papelera/limpieza-2026-11-07/_diag_horma9.ts` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `tests/_tmp_horma.ts` | `.cerebro-papelera/limpieza-2026-11-07/_tmp_horma.ts` | sonda de tandas de prueba ya cerradas (horma3..horma9): la valla viva del cable es tests/puertosCableados.test.ts |
| `ACTUALIZAR-A-1.0.0.bat` | `.cerebro-papelera/limpieza-2026-11-07/ACTUALIZAR-A-1.0.0.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `ACTUALIZAR-A-2.3.13.bat` | `.cerebro-papelera/limpieza-2026-11-07/ACTUALIZAR-A-2.3.13.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `ACTUALIZAR-A-2.3.14.bat` | `.cerebro-papelera/limpieza-2026-11-07/ACTUALIZAR-A-2.3.14.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `ACTUALIZAR-A-2.3.15.bat` | `.cerebro-papelera/limpieza-2026-11-07/ACTUALIZAR-A-2.3.15.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `ACTUALIZAR-A-2.3.23.bat` | `.cerebro-papelera/limpieza-2026-11-07/ACTUALIZAR-A-2.3.23.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `FIJAR-1.0.0.bat` | `.cerebro-papelera/limpieza-2026-11-07/FIJAR-1.0.0.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `FIJAR-VERSION-1.0.0.bat` | `.cerebro-papelera/limpieza-2026-11-07/FIJAR-VERSION-1.0.0.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `build-2.3.14.bat` | `.cerebro-papelera/limpieza-2026-11-07/build-2.3.14.bat` | uno-y-molino de version/build de un solo numero: reemplazado por FIJAR-VERSION.bat, que llama a `npm run deriva:fijar` (la unica semilla del numero es src/constants.ts) |
| `.tmp-test` | `.cerebro-papelera/limpieza-2026-11-07/.tmp-test` | temporal de parcheo que el propio scripts/empaquetar.mjs declara 'efimero por definicion' (ya quedaba fuera del ZIP) |
| `.tmp-parches` | `.cerebro-papelera/limpieza-2026-11-07/.tmp-parches` | temporal de parcheo que el propio scripts/empaquetar.mjs declara 'efimero por definicion' (ya quedaba fuera del ZIP) |

## Bytecode eliminado (3)

- `__pycache__/` (regenerable)
- `.cerebro-papelera/_limpieza-1793786728194/__pycache__/` (regenerable)
- `.cerebro-papelera/limpieza-2026-11-04/__pycache__/` (regenerable)

## Declarado INTOCABLE (y por qué no se tocó)

- `_f8f9.md` — lo leen tests/perfilParches.test.ts y scripts/insertar_fases.mjs
- `_tc_out.txt` — lo referencia scripts/empaquetar.mjs
- `__init__.py` — tests/espejo.test.ts:62 exige app/__init__.py (espejo FastAPI)

## Tampoco se tocó, a propósito

- `routers/`, `utils/`, `espejos_servidor/` y `__init__.py`: no son residuos. Son el
  espejo FastAPI del puente, y `tests/espejo.test.ts:62` **exige** que `app/__init__.py`
  exista. Moverlos rompería una valla viva.
- `.cerebro-db/`, `.proyectos/`, `.cerebronico/`, `.cerebro-papelera/`: son DATOS
  (memoria, proyectos generados, papelera previa). La casa no borra datos del usuario
  en una limpieza de comodidad.
- `microservicios/` y `scripts/levantar_worker.py`: órgano vivo del :5000.

## La consolidación que salió de acá

Ocho .bat de un solo uso (cinco `ACTUALIZAR-A-*`, dos `FIJAR-*`, un `build-2.3.14`) quedaron
reemplazados por **`FIJAR-VERSION.BAT`**, que no escribe espejos a mano: fija la semilla en
`src/constants.ts` con `scripts/fijar-version.mjs` y propaga con el derivador oficial
(`npm run deriva:fijar` + `npm run deriva`). Menos superficie donde un número quede atrás.


## Reclasificacion posterior (v1.0.3)

- `_f8f9.md` **salio** de la lista de intocables y se movio a
  `.cerebro-papelera/limpieza-2026-11-07/_f8f9.md`. Habia quedado ahi porque un `grep` lo encontraban
  `tests/perfilParches.test.ts` y `scripts/insertar_fases.mjs`; corrida la valla con `js-yaml`
  disponible se entiende al reves: `perfilParches` comprueba que **ya no este** (es el resto que deja
  `insertar_fases`, que lo usa como temporal). Movido, la suite paso de 30*1 a **31*0**.
  Leccion escrita: declarar algo intocable por un `grep`, sin correr la valla, es una defensa falsa.
