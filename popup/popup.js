
let input = document.getElementById('name')
let button  = document.getElementById('save')
let result = document.getElementById('result')


async function checkName(){
    let data = await chrome.storage.local.get("name")
    console.log(data.name)
    if(data.name && data.name.length !== 0){
        result.innerText = `Welcome, ${data.name}!` 
    }
}
checkName()

button.addEventListener('click', async () =>{
    data = input.value
  await chrome.storage.local.set({name: data });

  result.textContent = `Welcome, ${data}!`;
})