/**
 * RÉGLAGES DE CONSTRUCTION ANDROID, POSÉS PAR PLUGIN (02/12/2026, 1re version Google Play 1.6.0 (75)).
 *
 * `npx expo prebuild` réécrit android/ : une retouche à la main disparaîtrait sans bruit.
 *
 * 1. Signature d'envoi Google Play : la version release est signée avec la clé d'envoi si les
 *    propriétés TOURNESOL_UPLOAD_* existent (à mettre dans ~/.gradle/gradle.properties, jamais
 *    dans le dépôt). La clé et son mot de passe : `/Volumes/1To stock/Tournesol - Cles Android`.
 *    Sans ces propriétés, la release reste signée avec la clé de debug (essais locaux).
 *
 * 2. libworklets.so : avec Gradle 9 / AGP récents, react-native-worklets range sa bibliothèque
 *    dans intermediates/cxx/..., alors que reanimated et expo-modules-core la cherchent dans
 *    intermediates/cmake/<type>/obj/<abi>/. Sans correctif : « ninja: error: libworklets.so missing ».
 *    a) on recopie la bibliothèque à l'ancien emplacement après sa compilation ;
 *    b) expo-modules-core (main.cmake) est redirigé vers merged_native_libs, qui existe toujours.
 */
const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withProjectBuildGradle, withDangerousMod } = require('@expo/config-plugins');

const MARQUE_WORKLETS = '// Tournesol : libworklets.so';
const BLOC_WORKLETS = `
${MARQUE_WORKLETS} — recopiée de intermediates/cxx vers intermediates/cmake (voir plugins/android-build.js).
subprojects { p ->
  if (p.name == 'react-native-worklets') {
    p.afterEvaluate {
      p.tasks.matching { it.name.startsWith('buildCMake') }.configureEach { t ->
        t.doLast {
          def type = t.name.contains('Debug') ? 'debug' : 'release'
          p.fileTree("\${p.buildDir}/intermediates/cxx").matching { include '**/obj/*/libworklets.so' }.each { so ->
            def abi = so.parentFile.name
            p.copy { from so; into "\${p.buildDir}/intermediates/cmake/\${type}/obj/\${abi}" }
          }
        }
      }
    }
  }
}
`;

const SIGNATURE_UPLOAD = `        release {
            if (project.hasProperty('TOURNESOL_UPLOAD_STORE_FILE')) {
                storeFile file(TOURNESOL_UPLOAD_STORE_FILE)
                storePassword TOURNESOL_UPLOAD_STORE_PASSWORD
                keyAlias TOURNESOL_UPLOAD_KEY_ALIAS
                keyPassword TOURNESOL_UPLOAD_KEY_PASSWORD
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }
        debug {`;

function avecSignature(config) {
  return withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents;
    if (!g.includes('TOURNESOL_UPLOAD_STORE_FILE')) {
      g = g.replace(/signingConfigs \{\n\s*debug \{/, `signingConfigs {\n${SIGNATURE_UPLOAD}`);
      // La release utilise la signature release (le modèle Expo met « debug »).
      g = g.replace(/(release \{[^}]*?)signingConfig signingConfigs\.debug/, '$1signingConfig signingConfigs.release');
    }
    c.modResults.contents = g;
    return c;
  });
}

function avecWorklets(config) {
  return withProjectBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(MARQUE_WORKLETS)) c.modResults.contents += BLOC_WORKLETS;
    return c;
  });
}

function avecCmakeExpo(config) {
  return withDangerousMod(config, [
    'android',
    (c) => {
      const f = path.join(c.modRequest.projectRoot, 'node_modules/expo-modules-core/android/cmake/main.cmake');
      if (!fs.existsSync(f)) return c;
      let s = fs.readFileSync(f, 'utf8');
      const ancien = '"${REACT_NATIVE_WORKLETS_DIR}/android/build/intermediates/cmake/${BUILD_TYPE}/obj/${ANDROID_ABI}/libworklets.so"';
      if (s.includes(ancien)) {
        s = s.replace(
          ancien,
          '"${REACT_NATIVE_WORKLETS_DIR}/android/build/intermediates/merged_native_libs/${BUILD_TYPE}/merge${WORKLETS_VARIANT}NativeLibs/out/lib/${ANDROID_ABI}/libworklets.so"'
        );
        // Variante Gradle avec majuscule : release → Release.
        s = s.replace(
          /(\n[ \t]*)(set_target_properties\(\s*\n\s*worklets\b)/,
          '$1string(SUBSTRING "${BUILD_TYPE}" 0 1 _wf)$1string(TOUPPER "${_wf}" _wf)$1string(SUBSTRING "${BUILD_TYPE}" 1 -1 _wr)$1set(WORKLETS_VARIANT "${_wf}${_wr}")$1$2'
        );
        fs.writeFileSync(f, s);
      }
      return c;
    },
  ]);
}

module.exports = (config) => avecCmakeExpo(avecWorklets(avecSignature(config)));
