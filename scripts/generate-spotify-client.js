import { mkdir, readFile, writeFile } from "fs/promises";

const openapi = JSON.parse(
  await readFile(new URL("../openapi.json", import.meta.url), "utf-8")
);

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log("Generating Spotify client from OpenApi spec file...\n");
  await mkdir(targetDirectory, { recursive: true });

  const schemas = openapi.components.schemas;

  for (const typeName of Object.keys(schemas)) {
    await generateType(typeName, schemas[typeName]);
  }
}

async function generateType(typeName, typeSchema) {
  console.log(`Generating type ${typeName}...`);
  const generatedCode = getGeneratedCode(typeName, typeSchema);
  await writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getGeneratedCode(typeName, typeSchema) {
  const generatedType = getGeneratedType(typeSchema);

  const texte = JSON.stringify(typeSchema);
  const noms = [...new Set(
    [...texte.matchAll(/#\/components\/schemas\/([A-Za-z0-9_]+)/g)].map((m) => m[1])
  )].filter((nom) => nom !== typeName);

  const imports = noms
    .map((nom) => `import { ${nom} } from "./${nom}";`)
    .join("\n");

  return `${imports}\n\nexport type ${typeName} = ${generatedType};`;
}

function getGeneratedType(typeSchema) {
  if (typeSchema.$ref) {
    return typeSchema.$ref.split("/").pop();
  }
  if (typeSchema.allOf) {
    return "(" + typeSchema.allOf.map(getGeneratedType).join(" & ") + ")";
  }
  if (typeSchema.oneOf) {
    return "(" + typeSchema.oneOf.map(getGeneratedType).join(" | ") + ")";
  }
  switch (typeSchema.type) {      
    case "number":
    case "integer":
      return "number";
    case "string":
      return "string";
    case "boolean":
      return "boolean";
    case "object": {
      if (!typeSchema.properties) return "{}";
      const fields = Object.entries(typeSchema.properties).map(
        ([name, propSchema]) => `  ${name}: ${getGeneratedType(propSchema)};`
      );
      return `{\n${fields.join("\n")}\n}`;
    }
    case "array":
      return getGeneratedType(typeSchema.items) + "[]";
    default:
      return "";
  }
}

generateSpotifyClient();